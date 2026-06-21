'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Book, addBook, updateBook, deleteBook } from '@/lib/services/books';
import { Member } from '@/lib/services/members';
import { issueBook } from '@/lib/services/transactions';
import { createReservation } from '@/lib/services/reservations';
import styles from './books.module.css';

interface BooksClientProps {
  initialBooks: Book[];
  categories: string[];
  members: Member[];
}

export default function BooksClient({ initialBooks, categories, members }: BooksClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // URL States (reflecting in local values for forms)
  const searchQuery = searchParams.get('search') || '';
  const selectedCategory = searchParams.get('category') || 'All';
  const selectedAvailability = searchParams.get('availability') || 'all';

  // Modal States
  const [activeModal, setActiveModal] = useState<'add' | 'edit' | 'issue' | 'reserve' | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync filters to URL
  const updateFilters = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== 'All' && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    // Reset search on filter change to avoid mismatch
    if (key !== 'search') {
      params.delete('page'); // In case of pagination
    }
    router.push(`/books?${params.toString()}`);
  };

  // Action Handlers
  const handleAddSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    const result = await addBook(null, formData);

    if (result.error) {
      setErrorMsg(result.error);
    } else {
      setActiveModal(null);
      router.refresh();
    }
  };

  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    const result = await updateBook(null, formData);

    if (result.error) {
      setErrorMsg(result.error);
    } else {
      setActiveModal(null);
      setSelectedBook(null);
      router.refresh();
    }
  };

  const handleDelete = async (id: number, title: string) => {
    if (confirm(`Are you sure you want to delete "${title}"?`)) {
      const result = await deleteBook(id);
      if (result.error) {
        alert(result.error);
      } else {
        router.refresh();
      }
    }
  };

  const handleIssueSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    if (selectedBook) {
      formData.append('book_id', selectedBook.id.toString());
    }

    const result = await issueBook(null, formData);
    if (result.error) {
      setErrorMsg(result.error);
    } else {
      alert('Book issued successfully!');
      setActiveModal(null);
      setSelectedBook(null);
      router.refresh();
    }
  };

  const handleReserveSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    if (selectedBook) {
      formData.append('book_id', selectedBook.id.toString());
    }

    const result = await createReservation(null, formData);
    if (result.error) {
      setErrorMsg(result.error);
    } else {
      alert('Book reserved successfully!');
      setActiveModal(null);
      setSelectedBook(null);
      router.refresh();
    }
  };

  return (
    <div>
      <header className={styles.header}>
        <h1 className={styles.title}>Book Inventory</h1>
        <button 
          className="glow-btn"
          onClick={() => {
            setErrorMsg(null);
            setActiveModal('add');
          }}
        >
          Add New Book
        </button>
      </header>

      {/* Filter Bar */}
      <section className={styles.filterBar}>
        <div className={styles.searchWrapper}>
          {/* <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/></svg> */}
          <input
            type="text"
            className="input-field searchInput"
            placeholder="Search by title, author, or ISBN..."
            value={searchQuery}
            onChange={(e) => updateFilters('search', e.target.value)}
          />
        </div>

        <select 
          className={styles.selectInput}
          value={selectedCategory}
          onChange={(e) => updateFilters('category', e.target.value)}
        >
          <option value="All">All Categories</option>
          {categories.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select 
          className={styles.selectInput}
          value={selectedAvailability}
          onChange={(e) => updateFilters('availability', e.target.value)}
        >
          <option value="all">All Availability</option>
          <option value="available">Available Only</option>
          <option value="unavailable">Out of Stock</option>
        </select>
      </section>

      {/* Book Grid */}
      <section className={styles.bookGrid}>
        {initialBooks.length === 0 ? (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
            No books found matching the selected filters.
          </div>
        ) : (
          initialBooks.map((book) => {
            const isAvailable = book.available_copies > 0;
            const percentage = book.total_copies > 0 ? (book.available_copies / book.total_copies) * 100 : 0;
            
            // Dynamic bar coloring
            let barColor = 'var(--success)';
            if (book.available_copies === 0) barColor = 'var(--error)';
            else if (book.available_copies === 1) barColor = 'var(--warning)';

            return (
              <div key={book.id} className={`${styles.bookCard} glass-panel`}>
                <div className={styles.coverContainer}>
                  {book.cover_url ? (
                    <img src={book.cover_url} alt={book.title} className={styles.coverImage} />
                  ) : (
                    <div className={styles.coverFallback}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 19.5V15h16v4.5M4 19.5A2.5 2.5 0 0 0 6.5 22H20M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v13H6.5a2.5 2.5 0 0 0-2.5 2.5Z"/></svg>
                      <span className={styles.fallbackTitle}>{book.title}</span>
                    </div>
                  )}
                </div>

                <div className={styles.cardBody}>
                  <span className={styles.badgeCategory} style={{ background: 'rgba(6, 182, 212, 0.1)', color: 'var(--accent-secondary)' }}>
                    {book.category}
                  </span>
                  <h3 className={styles.bookTitle} title={book.title}>{book.title}</h3>
                  <p className={styles.bookAuthor}>by {book.author}</p>
                  
                  <div className={styles.bookMetaRow}>
                    <span className={styles.isbnText}>ISBN: {book.isbn}</span>
                  </div>

                  <div className={styles.stockContainer}>
                    <div className={styles.stockLabel}>
                      <span>Availability</span>
                      <span style={{ color: isAvailable ? 'var(--success)' : 'var(--error)', fontWeight: 600 }}>
                        {book.available_copies} / {book.total_copies} Left
                      </span>
                    </div>
                    <div className={styles.stockProgress}>
                      <div 
                        className={styles.stockBar} 
                        style={{ width: `${percentage}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.cardFooter}>
                  <button 
                    className={styles.editBtn} 
                    title="Edit Details"
                    onClick={() => {
                      setErrorMsg(null);
                      setSelectedBook(book);
                      setActiveModal('edit');
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                  </button>
                  <button 
                    className={styles.deleteBtn} 
                    title="Delete Book"
                    onClick={() => handleDelete(book.id, book.title)}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                  </button>

                  {isAvailable ? (
                    <button 
                      className={`${styles.actionBtn} glow-btn`} 
                      style={{ background: 'var(--accent-primary)' }}
                      onClick={() => {
                        setErrorMsg(null);
                        setSelectedBook(book);
                        setActiveModal('issue');
                      }}
                    >
                      Issue
                    </button>
                  ) : (
                    <button 
                      className={`${styles.actionBtn} glow-btn`} 
                      style={{ background: 'var(--accent-secondary)' }}
                      onClick={() => {
                        setErrorMsg(null);
                        setSelectedBook(book);
                        setActiveModal('reserve');
                      }}
                    >
                      Reserve
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Add Book Modal */}
      {activeModal === 'add' && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass-panel`}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Add New Book</h2>
              <button className={styles.closeBtn} onClick={() => setActiveModal(null)}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>
            
            {errorMsg && <div className="badge badge-danger" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>{errorMsg}</div>}

            <form onSubmit={handleAddSubmit} className={styles.modalForm}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Book Title *</label>
                <input type="text" name="title" required className="input-field" placeholder="e.g. Clean Code" />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Author *</label>
                <input type="text" name="author" required className="input-field" placeholder="e.g. Robert C. Martin" />
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>ISBN *</label>
                  <input type="text" name="isbn" required className="input-field" placeholder="e.g. 9780132350884" />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Category *</label>
                  <input type="text" name="category" required className="input-field" placeholder="e.g. Technology" />
                </div>
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Total Copies *</label>
                  <input type="number" name="total_copies" min="1" defaultValue="1" required className="input-field" />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Cover Image URL</label>
                  <input type="url" name="cover_url" className="input-field" placeholder="https://images.unsplash.com/..." />
                </div>
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Description</label>
                <textarea name="description" rows={3} className="input-field" style={{ resize: 'none' }} placeholder="Brief plot summary or details..."></textarea>
              </div>
              <div className={styles.formActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setActiveModal(null)}>Cancel</button>
                <button type="submit" className="glow-btn">Save Book</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Book Modal */}
      {activeModal === 'edit' && selectedBook && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass-panel`}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Edit Book Details</h2>
              <button className={styles.closeBtn} onClick={() => { setActiveModal(null); setSelectedBook(null); }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>
            
            {errorMsg && <div className="badge badge-danger" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>{errorMsg}</div>}

            <form onSubmit={handleEditSubmit} className={styles.modalForm}>
              <input type="hidden" name="id" value={selectedBook.id} />
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Book Title *</label>
                <input type="text" name="title" defaultValue={selectedBook.title} required className="input-field" />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Author *</label>
                <input type="text" name="author" defaultValue={selectedBook.author} required className="input-field" />
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>ISBN *</label>
                  <input type="text" name="isbn" defaultValue={selectedBook.isbn} required className="input-field" />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Category *</label>
                  <input type="text" name="category" defaultValue={selectedBook.category} required className="input-field" />
                </div>
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Total Copies *</label>
                  <input type="number" name="total_copies" min="0" defaultValue={selectedBook.total_copies} required className="input-field" />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Cover Image URL</label>
                  <input type="url" name="cover_url" defaultValue={selectedBook.cover_url || ''} className="input-field" />
                </div>
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Description</label>
                <textarea name="description" rows={3} defaultValue={selectedBook.description || ''} className="input-field" style={{ resize: 'none' }}></textarea>
              </div>
              <div className={styles.formActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => { setActiveModal(null); setSelectedBook(null); }}>Cancel</button>
                <button type="submit" className="glow-btn">Update Book</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issue Book Modal */}
      {activeModal === 'issue' && selectedBook && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass-panel`}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Issue Book</h2>
              <button className={styles.closeBtn} onClick={() => { setActiveModal(null); setSelectedBook(null); }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <span className={styles.subtitle}>Issuing:</span>
              <div className={styles.bookTitle} style={{ fontSize: '1.1rem', marginTop: '0.25rem' }}>{selectedBook.title}</div>
              <div className={styles.bookAuthor}>by {selectedBook.author}</div>
            </div>
            
            {errorMsg && <div className="badge badge-danger" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>{errorMsg}</div>}

            <form onSubmit={handleIssueSubmit} className={styles.modalForm}>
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
                <button type="button" className={styles.cancelBtn} onClick={() => { setActiveModal(null); setSelectedBook(null); }}>Cancel</button>
                <button type="submit" className="glow-btn">Issue Book</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reserve Book Modal */}
      {activeModal === 'reserve' && selectedBook && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalContent} glass-panel`}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Reserve Book</h2>
              <button className={styles.closeBtn} onClick={() => { setActiveModal(null); setSelectedBook(null); }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
              </button>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <span className={styles.subtitle}>Reserving (Out of Stock):</span>
              <div className={styles.bookTitle} style={{ fontSize: '1.1rem', marginTop: '0.25rem' }}>{selectedBook.title}</div>
              <div className={styles.bookAuthor}>by {selectedBook.author}</div>
            </div>
            
            {errorMsg && <div className="badge badge-danger" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>{errorMsg}</div>}

            <form onSubmit={handleReserveSubmit} className={styles.modalForm}>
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
                <button type="button" className={styles.cancelBtn} onClick={() => { setActiveModal(null); setSelectedBook(null); }}>Cancel</button>
                <button type="submit" className="glow-btn" style={{ background: 'var(--accent-secondary)' }}>Place Reservation</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
