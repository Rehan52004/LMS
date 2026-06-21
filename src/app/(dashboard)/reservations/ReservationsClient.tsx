'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Reservation, createReservation, cancelReservation } from '@/lib/services/reservations';
import { Book } from '@/lib/services/books';
import { Member } from '@/lib/services/members';
import styles from './reservations.module.css';

interface ReservationsClientProps {
  initialReservations: Reservation[];
  books: Book[];
  members: Member[];
}

export default function ReservationsClient({
  initialReservations,
  books,
  members
}: ReservationsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const statusFilter = searchParams.get('status') || 'all';

  const [activeModal, setActiveModal] = useState<'reserve' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateFilters = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`/reservations?${params.toString()}`);
  };

  const handleReserveSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    const result = await createReservation(null, formData);

    if (result.error) {
      setErrorMsg(result.error);
    } else {
      alert('Reservation placed successfully!');
      setActiveModal(null);
      router.refresh();
    }
  };

  const handleCancel = async (id: number) => {
    if (confirm('Cancel this book reservation?')) {
      const result = await cancelReservation(id);
      if (result.error) {
        alert(result.error);
      } else {
        alert('Reservation cancelled.');
        router.refresh();
      }
    }
  };

  // Only display books in reservation dropdown that are currently checked out
  const outOfStockBooks = books.filter(b => b.available_copies === 0);

  return (
    <div>
      <header className={styles.header}>
        <h1 className={styles.title}>Book Reservations Queue</h1>
        <button 
          className="glow-btn"
          style={{ background: 'var(--accent-secondary)' }}
          onClick={() => {
            setErrorMsg(null);
            setActiveModal('reserve');
          }}
        >
          Reserve a Book
        </button>
      </header>

      {/* Filters */}
      <section className={styles.filterBar}>
        <select
          className={styles.selectInput}
          value={statusFilter}
          onChange={(e) => updateFilters('status', e.target.value)}
        >
          <option value="all">All Reservations</option>
          <option value="pending">Pending Queue</option>
          <option value="fulfilled">Fulfilled</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </section>

      {/* Reservations Table */}
      <section className={`${styles.panel} glass-panel`}>
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Book Details</th>
                <th>Reserved For</th>
                <th>Reservation Date</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {initialReservations.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    No reservations found in the queue.
                  </td>
                </tr>
              ) : (
                initialReservations.map((res) => {
                  return (
                    <tr key={res.id}>
                      <td>
                        <div>
                          <div className={styles.bookTitle}>{res.book_title}</div>
                          <div className={styles.bookAuthor}>by {res.book_author}</div>
                        </div>
                      </td>
                      <td>
                        <div>
                          <div className={styles.memberName}>{res.member_name}</div>
                          <div className={styles.memberEmail}>{res.member_email}</div>
                        </div>
                      </td>
                      <td className={styles.dateText}>
                        {new Date(res.reservation_date).toLocaleString()}
                      </td>
                      <td>
                        {res.status === 'pending' && (
                          <span className="badge badge-warning">Waiting in Queue</span>
                        )}
                        {res.status === 'fulfilled' && (
                          <span className="badge badge-success">Fulfilled</span>
                        )}
                        {res.status === 'cancelled' && (
                          <span className="badge badge-danger">Cancelled</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {res.status === 'pending' && (
                          <button
                            className={styles.cancelBtn}
                            onClick={() => handleCancel(res.id)}
                          >
                            Cancel
                          </button>
                        )}
                        {res.status !== 'pending' && (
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

      {/* Reserve Modal */}
      {activeModal === 'reserve' && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass-panel`}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Create Reservation</h2>
              <button className={styles.closeBtn} onClick={() => setActiveModal(null)}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>

            {errorMsg && <div className="badge badge-danger" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>{errorMsg}</div>}

            <form onSubmit={handleReserveSubmit} className={styles.modalForm}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Select Checked-Out Book *</label>
                <select name="book_id" required className={styles.selectInput} style={{ width: '100%' }}>
                  <option value="">-- Choose Book --</option>
                  {outOfStockBooks.length === 0 ? (
                    <option disabled>No checked-out books currently</option>
                  ) : (
                    outOfStockBooks.map(b => (
                      <option key={b.id} value={b.id}>{b.title}</option>
                    ))
                  )}
                </select>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Only books with 0 available copies are eligible for reservation.</span>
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

              <div className={styles.formActions}>
                <button type="button" className={styles.modalCancelBtn} onClick={() => setActiveModal(null)}>Cancel</button>
                <button type="submit" className="glow-btn" style={{ background: 'var(--accent-secondary)' }}>Place Reservation</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
