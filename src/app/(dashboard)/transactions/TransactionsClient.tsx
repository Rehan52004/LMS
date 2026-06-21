'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Transaction, issueBook, returnBook, payFine } from '@/lib/services/transactions';
import { Book } from '@/lib/services/books';
import { Member } from '@/lib/services/members';
import styles from './transactions.module.css';

interface TransactionsClientProps {
  initialTransactions: Transaction[];
  books: Book[];
  members: Member[];
}

export default function TransactionsClient({
  initialTransactions,
  books,
  members
}: TransactionsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const searchQuery = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') || 'all';

  const [activeModal, setActiveModal] = useState<'issue' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateFilters = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`/transactions?${params.toString()}`);
  };

  const handleIssueSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    const result = await issueBook(null, formData);

    if (result.error) {
      setErrorMsg(result.error);
    } else {
      alert('Book issued successfully!');
      setActiveModal(null);
      router.refresh();
    }
  };

  const handleReturn = async (id: number, title: string) => {
    if (confirm(`Confirm return of "${title}"?`)) {
      const result = await returnBook(id);
      console.log('Return result:', result);
      if (result.error) {
        alert(result.error);
      } else {
        const fine = result.fineAmount ?? 0;
        if (fine > 0) {
          alert(`Book returned! Overdue fine calculated: $${fine.toFixed(2)}. Please record fine collection.`);
        } else {
          alert('Book returned on time. Transaction completed.');
        }
        router.refresh();
      }
    }
  };

  const handlePayFine = async (id: number) => {
    if (confirm('Record fine payment?')) {
      const result = await payFine(id);
      if (result.error) {
        alert(result.error);
      } else {
        alert('Fine paid successfully.');
        router.refresh();
      }
    }
  };

  // Only display books in checkout dropdown that are available
  const availableBooks = books.filter(b => b.available_copies > 0);

  return (
    <div>
      <header className={styles.header}>
        <h1 className={styles.title}>Book Issue & Return Logs</h1>
        <button 
          className="glow-btn"
          onClick={() => {
            setErrorMsg(null);
            setActiveModal('issue');
          }}
        >
          Issue New Book
        </button>
      </header>

      {/* Filters */}
      <section className={styles.filterBar}>
        <div className={styles.searchWrapper}>
          {/* <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg> */}
          <input
            type="text"
            className="input-field searchInput"
            placeholder="Search by book title, member name, or email..."
            value={searchQuery}
            onChange={(e) => updateFilters('search', e.target.value)}
          />
        </div>

        <select
          className={styles.selectInput}
          value={statusFilter}
          onChange={(e) => updateFilters('status', e.target.value)}
        >
          <option value="all">All Checkouts</option>
          <option value="active">Active (Borrowed)</option>
          <option value="overdue">Overdue Only</option>
          <option value="returned">Returned Logs</option>
        </select>
      </section>

      {/* Transactions Table */}
      <section className={`${styles.panel} glass-panel`}>
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Book Details</th>
                <th>Issued To</th>
                <th>Dates</th>
                <th>Fine Details</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {initialTransactions.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    No checkouts found matching criteria.
                  </td>
                </tr>
              ) : (
                initialTransactions.map((tx) => {
                  const isReturned = tx.return_date !== null;
                  const isOverdue = !isReturned && new Date(tx.due_date) < new Date();
                  const displayFine = tx.current_dynamic_fine || 0;

                  return (
                    <tr key={tx.id}>
                      <td>
                        <div className={styles.bookCell}>
                          <span className={styles.bookTitle}>{tx.book_title}</span>
                          <span className={styles.bookAuthor}>by {tx.book_author}</span>
                        </div>
                      </td>
                      <td>
                        <div className={styles.memberCell}>
                          <span className={styles.memberName}>{tx.member_name}</span>
                          <span className={styles.memberEmail}>{tx.member_email}</span>
                        </div>
                      </td>
                      <td>
                        <div className={styles.dateText}>
                          <div><span style={{ color: 'var(--text-secondary)' }}>Out:</span> {tx.issue_date}</div>
                          <div><span style={{ color: 'var(--text-secondary)' }}>Due:</span> {tx.due_date}</div>
                          {isReturned && (
                            <div><span style={{ color: 'var(--success)' }}>Ret:</span> {tx.return_date}</div>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className={styles.fineInfo}>
                          {isReturned ? (
                            <span className="badge badge-success">Returned</span>
                          ) : isOverdue ? (
                            <span className="badge badge-danger">Overdue</span>
                          ) : (
                            <span className="badge badge-info">Borrowed</span>
                          )}

                          {displayFine > 0 && (
                            <div style={{ marginTop: '0.2rem' }}>
                              <span className={styles.fineValue} style={{ color: tx.fine_paid ? 'var(--success)' : 'var(--error)' }}>
                                ${displayFine.toFixed(2)}
                              </span>
                              {tx.fine_paid === 1 ? (
                                <span className="badge badge-success" style={{ fontSize: '0.65rem', padding: '1px 4px', marginLeft: '6px' }}>Paid</span>
                              ) : (
                                <span className="badge badge-danger" style={{ fontSize: '0.65rem', padding: '1px 4px', marginLeft: '6px' }}>Unpaid</span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {!isReturned && (
                          <button
                            className={styles.cellBtn}
                            onClick={() => handleReturn(tx.id, tx.book_title)}
                          >
                            Return Book
                          </button>
                        )}

                        {isReturned && displayFine > 0 && tx.fine_paid === 0 && (
                          <button
                            className={`${styles.cellBtn} ${styles.payBtn}`}
                            onClick={() => handlePayFine(tx.id)}
                          >
                            Record Payment
                          </button>
                        )}
                        
                        {isReturned && (displayFine === 0 || tx.fine_paid === 1) && (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Issue Modal */}
      {activeModal === 'issue' && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass-panel`}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Issue Book</h2>
              <button className={styles.closeBtn} onClick={() => setActiveModal(null)}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>

            {errorMsg && <div className="badge badge-danger" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>{errorMsg}</div>}

            <form onSubmit={handleIssueSubmit} className={styles.modalForm}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Select Book *</label>
                <select name="book_id" required className={styles.selectInput} style={{ width: '100%' }}>
                  <option value="">-- Choose Book --</option>
                  {availableBooks.map(b => (
                    <option key={b.id} value={b.id}>{b.title} ({b.available_copies} available)</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Select Member *</label>
                <select name="member_id" required className={styles.selectInput} style={{ width: '100%' }}>
                  <option value="">-- Choose Member --</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Issue Duration (Days)</label>
                <select name="duration" className={styles.selectInput} style={{ width: '100%' }} defaultValue="14">
                  <option value="7">7 Days (1 Week)</option>
                  <option value="14">14 Days (2 Weeks)</option>
                  <option value="21">21 Days (3 Weeks)</option>
                  <option value="30">30 Days (1 Month)</option>
                </select>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setActiveModal(null)}>Cancel</button>
                <button type="submit" className="glow-btn">Issue Book</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
