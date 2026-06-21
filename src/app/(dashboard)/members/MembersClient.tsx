'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Member, MemberBorrowingHistory, getMemberBorrowingHistory } from '@/lib/services/members';
import { payFine } from '@/lib/services/transactions';
import styles from './members.module.css';


interface MembersClientProps {
  initialMembers: Member[];
}

export default function MembersClient({ initialMembers }: MembersClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const searchQuery = searchParams.get('search') || '';

  // Selection state
  const [selectedMember, setSelectedMember] = useState<Member | null>(() => initialMembers[0] ?? null);
  const [borrowingHistory, setBorrowingHistory] = useState<MemberBorrowingHistory[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Modals state
  const [activeModal, setActiveModal] = useState<'add' | 'edit' | null>(null);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBorrowingHistory = useCallback(async (member: Member) => {
    setLoadingHistory(true);
    try {
      const history = await getMemberBorrowingHistory(member.id);
      setBorrowingHistory(history);
    } catch (err) {
      console.error(err);
      setBorrowingHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (selectedMember) {
        void loadBorrowingHistory(selectedMember);
      } else {
        setBorrowingHistory([]);
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadBorrowingHistory, selectedMember]);

  const handleSelectMember = (member: Member) => {
    setSelectedMember(member);
  };

  const updateSearch = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set('search', value);
    } else {
      params.delete('search');
    }
    router.push(`/members?${params.toString()}`);
  };

  const handleRegisterSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    
    // Import dynamically to resolve circular dependency if any
    const { addMember } = await import('@/lib/services/members');
    const result = await addMember(null, formData);

    if (result.error) {
      setErrorMsg(result.error);
    } else {
      alert('Member registered successfully!');
      setActiveModal(null);
      router.refresh();
    }
  };

  const handleUpdateSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    
    const { updateMember } = await import('@/lib/services/members');
    const result = await updateMember(null, formData);

    if (result.error) {
      setErrorMsg(result.error);
    } else {
      alert('Member information updated!');
      setActiveModal(null);
      setEditingMember(null);
      // Reload details
      if (selectedMember) {
        // Fetch new information
        const updatedInfo = {
          id: selectedMember.id,
          name: formData.get('name') as string,
          email: formData.get('email') as string,
          phone: formData.get('phone') as string || null,
          address: formData.get('address') as string || null,
          created_at: selectedMember.created_at
        };
        setSelectedMember(updatedInfo);
      }
      router.refresh();
    }
  };

  const handleDeleteMember = async (member: Member) => {
    const activeCheckoutCount = borrowingHistory.filter(h => h.return_date === null).length;
    if (activeCheckoutCount > 0) {
      alert(`Cannot delete member "${member.name}" because they have ${activeCheckoutCount} active book checkouts.`);
      return;
    }

    if (confirm(`Are you sure you want to delete member "${member.name}"?`)) {
      const { deleteMember } = await import('@/lib/services/members');
      const result = await deleteMember(member.id);
      if (result.error) {
        alert(result.error);
      } else {
        alert('Member profile deleted.');
        setSelectedMember(null);
        router.refresh();
      }
    }
  };

  const handlePayFine = async (transactionId: number) => {
    if (confirm('Confirm fine payment received?')) {
      const result = await payFine(transactionId);
      if (result.error) {
        alert(result.error);
      } else {
        alert('Payment recorded!');
        // Refresh history
        if (selectedMember) {
          handleSelectMember(selectedMember);
        }
        router.refresh();
      }
    }
  };

  return (
    <div>
      <header className={styles.header}>
        <h1 className={styles.title}>Member Management</h1>
        <button 
          className="glow-btn"
          onClick={() => {
            setErrorMsg(null);
            setActiveModal('add');
          }}
        >
          Register Member
        </button>
      </header>

      <div className={styles.layoutSplit}>
        {/* Left column: Member directory list */}
        <section className={`${styles.directorySection} glass-panel`}>
          <div className={styles.searchBar}>
            {/*<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg> */}
            <input
              type="text"
              className="input-field searchInput"
              placeholder="Search members by name, email, or phone..."
              value={searchQuery}
              onChange={(e) => updateSearch(e.target.value)}
            />
          </div>

          <div className={styles.tableContainer}>
            <table className={styles.memberTable}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact Info</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {initialMembers.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                      No members registered.
                    </td>
                  </tr>
                ) : (
                  initialMembers.map((member) => (
                    <tr 
                      key={member.id} 
                      onClick={() => handleSelectMember(member)}
                      className={selectedMember?.id === member.id ? styles.selectedRow : ''}
                    >
                      <td>
                        <div className={styles.memberName}>{member.name}</div>
                        <div className={styles.memberPhone}>{member.phone || 'No phone'}</div>
                      </td>
                      <td className={styles.memberContact}>
                        {member.email}
                      </td>
                      <td className={styles.actionsCell} onClick={(e) => e.stopPropagation()}>
                        <button 
                          className={styles.editBtn} 
                          title="Edit Profile"
                          onClick={() => {
                            setErrorMsg(null);
                            setEditingMember(member);
                            setActiveModal('edit');
                          }}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                        </button>
                        <button 
                          className={styles.deleteBtn} 
                          title="Delete Profile"
                          onClick={() => handleDeleteMember(member)}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right column: Selected member profile & borrowing history */}
        <section className={`${styles.detailPanel} glass-panel`}>
          {selectedMember ? (
            <>
              <div className={styles.detailHeader}>
                <h2 className={styles.detailName}>{selectedMember.name}</h2>
                <div className={styles.detailEmail}>{selectedMember.email}</div>
              </div>

              <div className={styles.profileInfoGrid}>
                <div>
                  <div className={styles.infoLabel}>Phone</div>
                  <div className={styles.infoValue}>{selectedMember.phone || 'Not provided'}</div>
                </div>
                <div>
                  <div className={styles.infoLabel}>Address</div>
                  <div className={styles.infoValue}>{selectedMember.address || 'Not provided'}</div>
                </div>
                <div>
                  <div className={styles.infoLabel}>Registered On</div>
                  <div className={styles.infoValue}>{new Date(selectedMember.created_at).toLocaleDateString()}</div>
                </div>
              </div>

              <div>
                <h3 className={styles.historyTitle} style={{ marginBottom: '0.75rem' }}>Borrowing History</h3>
                <div className={styles.historySection}>
                  {loadingHistory ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading borrow logs...</div>
                  ) : borrowingHistory.length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No checkout history found for this member.</div>
                  ) : (
                    borrowingHistory.map((item) => {
                      const isReturned = item.return_date !== null;
                      const isOverdue = !isReturned && new Date(item.due_date) < new Date();
                      
                      // Calculate dynamic fine if not returned
                      const displayFine = !isReturned
                        ? Math.max(0, Math.ceil((new Date().getTime() - new Date(item.due_date).getTime()) / (1000 * 60 * 60 * 24))) * 1.00
                        : item.fine_amount;

                      return (
                        <div key={item.transaction_id} className={styles.historyItem}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            <div className={styles.historyBookTitle}>{item.book_title}</div>
                            <div className={styles.historyBookAuthor}>by {item.book_author}</div>
                            <div className={styles.historyDates}>
                              Issued: {new Date(item.issue_date).toLocaleDateString()}<br/>
                              Due: {new Date(item.due_date).toLocaleDateString()}
                            </div>
                          </div>

                          <div className={styles.historyStatus}>
                            {isReturned ? (
                              <span className="badge badge-success">Returned</span>
                            ) : isOverdue ? (
                              <span className="badge badge-danger">Overdue</span>
                            ) : (
                              <span className="badge badge-info">Borrowed</span>
                            )}

                            {displayFine > 0 && (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginTop: '0.25rem' }}>
                                <span style={{ fontSize: '0.75rem', color: item.fine_paid ? 'var(--success)' : 'var(--error)', fontWeight: 600 }}>
                                  Fine: ${displayFine.toFixed(2)}
                                </span>
                                {!item.fine_paid && isReturned && (
                                  <button 
                                    className="glow-btn"
                                    style={{ padding: '2px 8px', fontSize: '0.7rem', marginTop: '4px', borderRadius: '4px', background: 'var(--success)' }}
                                    onClick={() => handlePayFine(item.transaction_id)}
                                  >
                                    Pay Fine
                                  </button>
                                )}
                                {!item.fine_paid && !isReturned && (
                                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Pay upon return</span>
                                )}
                                {item.fine_paid === 1 && (
                                  <span className="badge badge-success" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Paid</span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              Select a member from the directory to view their profile details and borrowing log.
            </div>
          )}
        </section>
      </div>

      {/* Add Member Modal */}
      {activeModal === 'add' && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass-panel`}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Register New Member</h2>
              <button className={styles.closeBtn} onClick={() => setActiveModal(null)}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>

            {errorMsg && <div className="badge badge-danger" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>{errorMsg}</div>}

            <form onSubmit={handleRegisterSubmit} className={styles.modalForm}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Full Name *</label>
                <input type="text" name="name" required className="input-field" placeholder="e.g. John Doe" />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Email Address *</label>
                <input type="email" name="email" required className="input-field" placeholder="e.g. john@email.com" />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Phone Number</label>
                <input type="text" name="phone" className="input-field" placeholder="e.g. 555-0199" />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Physical Address</label>
                <input type="text" name="address" className="input-field" placeholder="e.g. 123 Main St, Seattle" />
              </div>
              <div className={styles.formActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setActiveModal(null)}>Cancel</button>
                <button type="submit" className="glow-btn">Register</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {activeModal === 'edit' && editingMember && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass-panel`}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Edit Member Info</h2>
              <button className={styles.closeBtn} onClick={() => { setActiveModal(null); setEditingMember(null); }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>

            {errorMsg && <div className="badge badge-danger" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>{errorMsg}</div>}

            <form onSubmit={handleUpdateSubmit} className={styles.modalForm}>
              <input type="hidden" name="id" value={editingMember.id} />
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Full Name *</label>
                <input type="text" name="name" defaultValue={editingMember.name} required className="input-field" />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Email Address *</label>
                <input type="email" name="email" defaultValue={editingMember.email} required className="input-field" />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Phone Number</label>
                <input type="text" name="phone" defaultValue={editingMember.phone || ''} className="input-field" />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Physical Address</label>
                <input type="text" name="address" defaultValue={editingMember.address || ''} className="input-field" />
              </div>
              <div className={styles.formActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => { setActiveModal(null); setEditingMember(null); }}>Cancel</button>
                <button type="submit" className="glow-btn">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
