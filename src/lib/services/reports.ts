'use server';

import { db } from '../db';
import { getOverdueDays } from './transactions';

export interface DashboardStats {
  totalBooks: number;
  totalMembers: number;
  activeIssues: number;
  overdueBooks: number;
  totalUnpaidFines: number;
}

export interface PopularBook {
  id: number;
  title: string;
  author: string;
  category: string;
  borrow_count: number;
}

export interface MonthlyStat {
  month: string; // e.g. "Jan", "Feb"
  count: number;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  try {
    const todayStr = new Date().toISOString().split('T')[0];

    // 1. Total unique books & total physical copies
    const booksStat = db.prepare('SELECT SUM(total_copies) as total_copies FROM books').get() as { total_copies: number | null };
    const totalBooks = booksStat.total_copies || 0;

    // 2. Total members
    const membersStat = db.prepare('SELECT COUNT(*) as count FROM members').get() as { count: number };
    const totalMembers = membersStat.count;

    // 3. Active issues
    const activeStat = db.prepare('SELECT COUNT(*) as count FROM transactions WHERE return_date IS NULL').get() as { count: number };
    const activeIssues = activeStat.count;

    // 4. Overdue books
    const overdueStat = db.prepare('SELECT COUNT(*) as count FROM transactions WHERE return_date IS NULL AND due_date < ?').get(todayStr) as { count: number };
    const overdueBooks = overdueStat.count;

    // 5. Total Unpaid Fines
    // Sum of returned unpaid fines + dynamic fines from unreturned overdue checkouts
    const returnedUnpaidFines = db.prepare('SELECT SUM(fine_amount) as sum FROM transactions WHERE return_date IS NOT NULL AND fine_paid = 0').get() as { sum: number | null };
    let totalUnpaidFines = returnedUnpaidFines.sum || 0;

    const activeOverdueTransactions = db.prepare(
      'SELECT due_date FROM transactions WHERE return_date IS NULL AND due_date < ?'
    ).all(todayStr) as { due_date: string }[];

    const FINE_RATE_PER_DAY = 1.00;
    for (const t of activeOverdueTransactions) {
      const daysOverdue = await getOverdueDays(t.due_date, null);
      totalUnpaidFines += daysOverdue * FINE_RATE_PER_DAY;
    }

    return {
      totalBooks,
      totalMembers,
      activeIssues,
      overdueBooks,
      totalUnpaidFines
    };
  } catch (err) {
    console.error('Error fetching dashboard stats:', err);
    return {
      totalBooks: 0,
      totalMembers: 0,
      activeIssues: 0,
      overdueBooks: 0,
      totalUnpaidFines: 0
    };
  }
}

export async function getPopularBooks(limit = 5): Promise<PopularBook[]> {
  try {
    const query = `
      SELECT 
        b.id,
        b.title,
        b.author,
        b.category,
        COUNT(t.id) as borrow_count
      FROM books b
      LEFT JOIN transactions t ON b.id = t.book_id
      GROUP BY b.id
      ORDER BY borrow_count DESC, b.title ASC
      LIMIT ?
    `;
    const books = db.prepare(query).all(limit) as PopularBook[];
    return books;
  } catch (err) {
    console.error('Error fetching popular books:', err);
    return [];
  }
}

export async function getRecentBooks(limit = 5): Promise<any[]> {
  try {
    const query = 'SELECT * FROM books ORDER BY id DESC LIMIT ?';
    return db.prepare(query).all(limit);
  } catch (err) {
    console.error('Error fetching recent books:', err);
    return [];
  }
}

export async function getMonthlyBorrowingStats(): Promise<MonthlyStat[]> {
  try {
    // Current year checkouts grouped by month
    const currentYear = new Date().getFullYear();
    const query = `
      SELECT 
        strftime('%m', issue_date) as month_num,
        COUNT(*) as count
      FROM transactions
      WHERE strftime('%Y', issue_date) = ?
      GROUP BY month_num
      ORDER BY month_num ASC
    `;
    const rows = db.prepare(query).all(currentYear.toString()) as { month_num: string; count: number }[];

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const statsMap: Record<string, number> = {};
    months.forEach(m => { statsMap[m] = 0; });

    rows.forEach(r => {
      const idx = parseInt(r.month_num, 10) - 1;
      if (idx >= 0 && idx < 12) {
        statsMap[months[idx]] = r.count;
      }
    });

    return months.map(m => ({
      month: m,
      count: statsMap[m]
    }));
  } catch (err) {
    console.error('Error fetching monthly stats:', err);
    return [];
  }
}

export async function getCategoryDistribution(): Promise<{ category: string; count: number }[]> {
  try {
    const query = `
      SELECT category, SUM(total_copies) as count
      FROM books
      GROUP BY category
      ORDER BY count DESC
    `;
    return db.prepare(query).all() as { category: string; count: number }[];
  } catch (err) {
    console.error('Error fetching category distribution:', err);
    return [];
  }
}
