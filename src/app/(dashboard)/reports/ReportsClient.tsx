'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Transaction, payFine } from '@/lib/services/transactions';
import { PopularBook } from '@/lib/services/reports';
import styles from './reports.module.css';

interface ReportsClientProps {
  transactions: Transaction[];
  popularBooks: PopularBook[];
}

type TabType = 'issued' | 'returned' | 'overdue' | 'fines' | 'popular';

export default function ReportsClient({ transactions, popularBooks }: ReportsClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>('issued');

  // Derive reports dynamically in client for speed & zero network lag
  const today = new Date();
  today.setHours(0,0,0,0);

  const issuedList = transactions.filter(t => t.return_date === null);
  const returnedList = transactions.filter(t => t.return_date !== null);
  const overdueList = transactions.filter(t => t.return_date === null && new Date(t.due_date) < today);
  
  const fineList = transactions.filter(t => {
    const hasStoredFine = (t.fine_amount || 0) > 0;
    const isOverdue = t.return_date === null && new Date(txDueDate(t.due_date)) < today;
    return hasStoredFine || isOverdue;
  });

  // Calculate metrics
  let totalFinesCollected = 0;
  let outstandingReturnedFines = 0;
  let outstandingActiveFines = 0;

  transactions.forEach(t => {
    const isReturned = t.return_date !== null;
    const isPaid = t.fine_paid === 1;

    if (isReturned) {
      if (isPaid) {
        totalFinesCollected += t.fine_amount;
      } else {
        outstandingReturnedFines += t.fine_amount;
      }
    } else {
      // Dynamic fine for active overdue
      const dueDate = new Date(t.due_date);
      dueDate.setHours(0,0,0,0);
      if (dueDate < today) {
        const diff = today.getTime() - dueDate.getTime();
        const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
        outstandingActiveFines += days * 1.00;
      }
    }
  });

  const totalFinesOutstanding = outstandingReturnedFines + outstandingActiveFines;

  const handlePayFine = async (id: number) => {
    if (confirm('Record fine payment?')) {
      const result = await payFine(id);
      if (result.error) {
        alert(result.error);
      } else {
        alert('Payment recorded!');
        router.refresh();
      }
    }
  };

  function txDueDate(dueDateStr: string) {
    return dueDateStr;
  }

  return (
    <div>
      <header className={styles.header}>
        <h1 className={styles.title}>Reports & Analytics</h1>
      </header>

      {/* Tabs */}
      <div className={styles.tabsBar}>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'issued' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('issued')}
        >
          Issued Books ({issuedList.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'returned' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('returned')}
        >
          Returned Books ({returnedList.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'overdue' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('overdue')}
        >
          Overdue Books ({overdueList.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'fines' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('fines')}
        >
          Fine Collection
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'popular' ? styles.activeTabBtn : ''}`}
          onClick={() => setActiveTab('popular')}
        >
          Most Borrowed
        </button>
      </div>

      {/* Print Trigger */}
      <div className={styles.actionBar}>
        <button className={styles.printBtn} onClick={() => window.print()}>
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>
          Print Report
        </button>
      </div>

      {/* Conditional Content by Tab */}
      
      {activeTab === 'issued' && (
        <section className={`${styles.panel} glass-panel`}>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Issued To</th>
                  <th>Issue Date</th>
                  <th>Due Date</th>
                  <th>Overdue Status</th>
                </tr>
              </thead>
              <tbody>
                {issuedList.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No books are currently issued.</td>
                  </tr>
                ) : (
                  issuedList.map(tx => {
                    const isOverdue = new Date(tx.due_date) < today;
                    return (
                      <tr key={tx.id}>
                        <td className={styles.boldText}>{tx.book_title}</td>
                        <td>
                          <div>{tx.member_name}</div>
                          <div className={styles.mutedText}>{tx.member_email}</div>
                        </td>
                        <td className={styles.dateText}>{tx.issue_date}</td>
                        <td className={styles.dateText}>{tx.due_date}</td>
                        <td>
                          {isOverdue ? (
                            <span className="badge badge-danger">Overdue</span>
                          ) : (
                            <span className="badge badge-info">On Time</span>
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
      )}

      {activeTab === 'returned' && (
        <section className={`${styles.panel} glass-panel`}>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Returned By</th>
                  <th>Issue Date</th>
                  <th>Return Date</th>
                  <th>Fines Incurred</th>
                </tr>
              </thead>
              <tbody>
                {returnedList.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No returned book logs.</td>
                  </tr>
                ) : (
                  returnedList.map(tx => (
                    <tr key={tx.id}>
                      <td className={styles.boldText}>{tx.book_title}</td>
                      <td>
                        <div>{tx.member_name}</div>
                        <div className={styles.mutedText}>{tx.member_email}</div>
                      </td>
                      <td className={styles.dateText}>{tx.issue_date}</td>
                      <td className={styles.dateText}>{tx.return_date}</td>
                      <td>
                        {tx.fine_amount > 0 ? (
                          <span style={{ color: tx.fine_paid ? 'var(--success)' : 'var(--error)', fontWeight: 600 }}>
                            ${tx.fine_amount.toFixed(2)} ({tx.fine_paid ? 'Paid' : 'Unpaid'})
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>None</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'overdue' && (
        <section className={`${styles.panel} glass-panel`}>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Borrower</th>
                  <th>Due Date</th>
                  <th>Days Overdue</th>
                  <th>Accumulated Fine</th>
                </tr>
              </thead>
              <tbody>
                {overdueList.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No overdue books. Outstanding checkouts are healthy!</td>
                  </tr>
                ) : (
                  overdueList.map(tx => {
                    const diffTime = today.getTime() - new Date(tx.due_date).getTime();
                    const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    const fine = days * 1.00;

                    return (
                      <tr key={tx.id}>
                        <td className={styles.boldText}>{tx.book_title}</td>
                        <td>
                          <div>{tx.member_name}</div>
                          <div className={styles.mutedText}>{tx.member_email}</div>
                        </td>
                        <td className={styles.dateText}>{tx.due_date}</td>
                        <td className={styles.boldText} style={{ color: 'var(--error)' }}>{days} days</td>
                        <td className={styles.boldText} style={{ color: 'var(--error)' }}>${fine.toFixed(2)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'fines' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Summary boxes */}
          <div className={styles.summaryGrid}>
            <div className={`${styles.summaryCard} glass-panel`} style={{ borderLeft: '4px solid var(--success)' }}>
              <span className={styles.summaryLabel}>Total Fines Collected</span>
              <span className={styles.summaryValue} style={{ color: 'var(--success)' }}>${totalFinesCollected.toFixed(2)}</span>
            </div>
            <div className={`${styles.summaryCard} glass-panel`} style={{ borderLeft: '4px solid var(--error)' }}>
              <span className={styles.summaryLabel}>Total Fines Outstanding</span>
              <span className={styles.summaryValue} style={{ color: 'var(--error)' }}>${totalFinesOutstanding.toFixed(2)}</span>
            </div>
            <div className={`${styles.summaryCard} glass-panel`} style={{ borderLeft: '4px solid var(--warning)' }}>
              <span className={styles.summaryLabel}>Unpaid Returned Fines</span>
              <span className={styles.summaryValue} style={{ color: 'var(--warning)' }}>${outstandingReturnedFines.toFixed(2)}</span>
            </div>
          </div>

          {/* Fines table */}
          <section className={`${styles.panel} glass-panel`}>
            <div className={styles.tableContainer}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Book & Borrower</th>
                    <th>Returned?</th>
                    <th>Due Date</th>
                    <th>Fine Amount</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {fineList.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No transactions with fines found.</td>
                    </tr>
                  ) : (
                    fineList.map(tx => {
                      const isReturned = tx.return_date !== null;
                      
                      let displayFine = tx.fine_amount;
                      if (!isReturned) {
                        const diffTime = today.getTime() - new Date(tx.due_date).getTime();
                        const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                        displayFine = days * 1.00;
                      }

                      return (
                        <tr key={tx.id}>
                          <td>
                            <div className={styles.boldText}>{tx.book_title}</div>
                            <div className={styles.mutedText}>{tx.member_name} ({tx.member_email})</div>
                          </td>
                          <td>
                            {isReturned ? (
                              <span className="badge badge-success">Returned</span>
                            ) : (
                              <span className="badge badge-danger">Overdue Active</span>
                            )}
                          </td>
                          <td className={styles.dateText}>{tx.due_date}</td>
                          <td className={styles.boldText} style={{ color: tx.fine_paid ? 'var(--success)' : 'var(--error)' }}>
                            ${displayFine.toFixed(2)}
                          </td>
                          <td>
                            {tx.fine_paid === 1 ? (
                              <span className="badge badge-success">Paid</span>
                            ) : (
                              <span className="badge badge-danger">Unpaid</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {isReturned && tx.fine_paid === 0 ? (
                              <button 
                                className={styles.payCellBtn}
                                onClick={() => handlePayFine(tx.id)}
                              >
                                Record Pay
                              </button>
                            ) : !isReturned ? (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Pay on Return</span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Settled</span>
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
        </div>
      )}

      {activeTab === 'popular' && (
        <section className={`${styles.panel} glass-panel`}>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Book Title</th>
                  <th>Author</th>
                  <th>Category</th>
                  <th>Total Borrowings</th>
                </tr>
              </thead>
              <tbody>
                {popularBooks.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No borrowing statistics yet.</td>
                  </tr>
                ) : (
                  popularBooks.map((book, index) => (
                    <tr key={book.id}>
                      <td className={styles.boldText}>#{index + 1}</td>
                      <td className={styles.boldText}>{book.title}</td>
                      <td>{book.author}</td>
                      <td>
                        <span className="badge badge-info">{book.category}</span>
                      </td>
                      <td className={styles.boldText} style={{ color: 'var(--accent-secondary)' }}>
                        {book.borrow_count} checkouts
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
