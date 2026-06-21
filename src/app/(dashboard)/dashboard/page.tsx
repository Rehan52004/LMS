import { 
  getDashboardStats, 
  getPopularBooks, 
  getRecentBooks, 
  getMonthlyBorrowingStats,
  getCategoryDistribution
} from '@/lib/services/reports';
import Link from 'next/link';
import styles from './dashboard.module.css';

export const revalidate = 0; // Dynamic server component

export default async function DashboardPage() {
  const [stats, popularBooks, recentBooks, monthlyStats, categories] = await Promise.all([
    getDashboardStats(),
    getPopularBooks(4),
    getRecentBooks(4),
    getMonthlyBorrowingStats(),
    getCategoryDistribution()
  ]);

  // Find max value in monthly stats to scale pure CSS bars
  const maxCheckoutCount = Math.max(...monthlyStats.map(s => s.count), 1);

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div>
      <header className={styles.header}>
        <h1 className={styles.title}>Dashboard</h1>
        <p className={styles.subtitle}>Welcome back! Today is {formattedDate}</p>
      </header>

      {/* Stats Grid */}
      <section className={styles.statsGrid}>
        <div className={`${styles.statCard} ${styles.statCardBlue} glass-panel`}>
          <div className={styles.statIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/></svg>
          </div>
          <div className={styles.statInfo}>
            <span className={styles.statValue}>{stats.totalBooks}</span>
            <span className={styles.statLabel}>Total Books (Copies)</span>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statCardCyan} glass-panel`}>
          <div className={styles.statIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
          </div>
          <div className={styles.statInfo}>
            <span className={styles.statValue}>{stats.totalMembers}</span>
            <span className={styles.statLabel}>Total Members</span>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statCardAmber} glass-panel`}>
          <div className={styles.statIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 20h20"/><path d="M5 17h14v-3H5v3z"/><path d="M9 14V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10"/></svg>
          </div>
          <div className={styles.statInfo}>
            <span className={styles.statValue}>{stats.activeIssues}</span>
            <span className={styles.statLabel}>Books Checked Out</span>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statCardRose} glass-panel`}>
          <div className={styles.statIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
          </div>
          <div className={styles.statInfo}>
            <span className={styles.statValue}>{stats.overdueBooks}</span>
            <span className={styles.statLabel}>Overdue Books</span>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statCardEmerald} glass-panel`}>
          <div className={styles.statIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" x2="12" y1="1" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
          <div className={styles.statInfo}>
            <span className={styles.statValue}>${stats.totalUnpaidFines.toFixed(2)}</span>
            <span className={styles.statLabel}>Unpaid Overdue Fines</span>
          </div>
        </div>
      </section>

      {/* Main Grid Content */}
      <section className={styles.contentGrid}>
        {/* Left Column: Monthly Stats & Popular Books */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', flexFlow: 'column' }}>
          {/* Monthly Borrowing Activity Chart */}
          <div className={`${styles.panel} glass-panel`}>
            <h2 className={styles.panelTitle}>
              <span>Monthly Borrowing Trends ({new Date().getFullYear()})</span>
              <span className={styles.subtitle}>Checkouts per month</span>
            </h2>
            <div className={styles.chartWrapper}>
              {monthlyStats.map((item) => {
                const percentageHeight = (item.count / maxCheckoutCount) * 100;
                return (
                  <div key={item.month} className={styles.chartColumn}>
                    <div className={styles.chartBarContainer}>
                      <div 
                        className={styles.chartBar} 
                        style={{ height: `${Math.max(percentageHeight, 3)}%` }}
                      >
                        <span className={styles.chartBarTooltip}>
                          {item.count} {item.count === 1 ? 'checkout' : 'checkouts'}
                        </span>
                      </div>
                    </div>
                    <span className={styles.chartBarLabel}>{item.month}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Popular Books */}
          <div className={`${styles.panel} glass-panel`}>
            <h2 className={styles.panelTitle}>
              <span>Most Borrowed Books</span>
              <Link href="/books" className={styles.panelLink}>View All Books</Link>
            </h2>
            <div className={styles.popularList}>
              {popularBooks.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>No borrowing transactions found.</div>
              ) : (
                popularBooks.map((book) => (
                  <div key={book.id} className={styles.rowItem}>
                    <div className={styles.bookMeta}>
                      <div className={styles.bookImagePlaceholder}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5V15h16v4.5M4 19.5A2.5 2.5 0 0 0 6.5 22H20M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v13H6.5a2.5 2.5 0 0 0-2.5 2.5Z"/></svg>
                      </div>
                      <div className={styles.bookDetails}>
                        <span className={styles.bookTitle}>{book.title}</span>
                        <span className={styles.bookAuthor}>by {book.author}</span>
                        <span className={styles.badgeCategory}>{book.category}</span>
                      </div>
                    </div>
                    <div className={styles.rowStat}>
                      <span className={styles.rowStatValue}>{book.borrow_count}</span>
                      <span className={styles.rowStatLabel}>times borrowed</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Recent Books & Categories */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', flexFlow: 'column' }}>
          {/* Recently Added */}
          <div className={`${styles.panel} glass-panel`}>
            <h2 className={styles.panelTitle}>
              <span>Recently Added</span>
              <Link href="/books" className={styles.panelLink}>Manage</Link>
            </h2>
            <div className={styles.recentList}>
              {recentBooks.map((book) => (
                <div key={book.id} className={styles.rowItem}>
                  <div className={styles.bookMeta}>
                    {book.cover_url ? (
                      <img src={book.cover_url} alt={book.title} className={styles.bookThumb} />
                    ) : (
                      <div className={styles.bookImagePlaceholder}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5V15h16v4.5M4 19.5A2.5 2.5 0 0 0 6.5 22H20M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v13H6.5a2.5 2.5 0 0 0-2.5 2.5Z"/></svg>
                      </div>
                    )}
                    <div className={styles.bookDetails}>
                      <span className={styles.bookTitle} style={{
                        maxWidth: '160px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>{book.title}</span>
                      <span className={styles.bookAuthor}>by {book.author}</span>
                      <span className={styles.badgeCategory} style={{ background: 'rgba(6, 182, 212, 0.1)', color: 'var(--accent-secondary)' }}>{book.category}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Book Categories */}
          <div className={`${styles.panel} glass-panel`}>
            <h2 className={styles.panelTitle}>
              <span>Category Distribution</span>
            </h2>
            <div className={styles.recentList}>
              {categories.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>No books in catalog.</div>
              ) : (
                categories.map((cat) => (
                  <div key={cat.category} className={styles.rowItem}>
                    <span className={styles.bookTitle}>{cat.category}</span>
                    <span className="badge badge-info">
                      {cat.count} {cat.count === 1 ? 'copy' : 'copies'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
