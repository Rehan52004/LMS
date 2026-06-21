'use server';

import { db } from '../db';
import { revalidatePath } from 'next/cache';

export interface Transaction {
  id: number;
  book_id: number;
  book_title: string;
  book_author: string;
  member_id: number;
  member_name: string;
  member_email: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  fine_amount: number;
  fine_paid: number;
  current_dynamic_fine?: number; // Computed on-the-fly if overdue and not returned
}

const DEFAULT_BORROW_DAYS = 14;
const FINE_RATE_PER_DAY = 1.00; // $1.00 per day

// Helper to compute dynamic fine for active transactions
export async function getOverdueDays(dueDateStr: string, returnDateStr: string | null): Promise<number> {
  const due = new Date(dueDateStr);
  // Set time to midnight for clean comparison
  due.setHours(0, 0, 0, 0);

  const end = returnDateStr ? new Date(returnDateStr) : new Date();
  end.setHours(0, 0, 0, 0);

  const diffTime = end.getTime() - due.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
}

export async function getTransactions(
  status?: 'active' | 'returned' | 'overdue' | 'all',
  searchQuery?: string
): Promise<Transaction[]> {
  try {
    let query = `
      SELECT 
        t.id,
        t.book_id,
        b.title as book_title,
        b.author as book_author,
        t.member_id,
        m.name as member_name,
        m.email as member_email,
        t.issue_date,
        t.due_date,
        t.return_date,
        t.fine_amount,
        t.fine_paid
      FROM transactions t
      JOIN books b ON t.book_id = b.id
      JOIN members m ON t.member_id = m.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (searchQuery) {
      query += ' AND (b.title LIKE ? OR m.name LIKE ? OR m.email LIKE ?)';
      const wildcard = `%${searchQuery}%`;
      params.push(wildcard, wildcard, wildcard);
    }

    if (status === 'active') {
      query += ' AND t.return_date IS NULL';
    } else if (status === 'returned') {
      query += ' AND t.return_date IS NOT NULL';
    } else if (status === 'overdue') {
      // Overdue means return_date is NULL and due_date is before today
      const todayStr = new Date().toISOString().split('T')[0];
      query += ' AND t.return_date IS NULL AND t.due_date < ?';
      params.push(todayStr);
    }

    query += ' ORDER BY t.issue_date DESC';
    const rows = db.prepare(query).all(...params) as Transaction[];

    // Map and inject dynamic fine calculations (getOverdueDays is async, use Promise.all)
    const enriched = await Promise.all(
      rows.map(async (r) => {
        let current_dynamic_fine = 0;
        if (!r.return_date) {
          const daysOverdue = await getOverdueDays(r.due_date, null);
          current_dynamic_fine = daysOverdue * FINE_RATE_PER_DAY;
        } else {
          current_dynamic_fine = r.fine_amount;
        }
        return {
          ...r,
          current_dynamic_fine
        };
      })
    );
    return enriched;
  } catch (err) {
    console.error('Error fetching transactions:', err);
    return [];
  }
}

export async function issueBook(prevState: any, formData: FormData) {
  const bookIdStr = formData.get('book_id') as string;
  const memberIdStr = formData.get('member_id') as string;
  const durationStr = formData.get('duration') as string; // Optional custom days

  if (!bookIdStr || !memberIdStr) {
    return { error: 'Please select both a book and a member.' };
  }

  const book_id = parseInt(bookIdStr, 10);
  const member_id = parseInt(memberIdStr, 10);
  const durationDays = durationStr ? parseInt(durationStr, 10) : DEFAULT_BORROW_DAYS;

  try {
    // 1. Verify book has available copies
    const book = db.prepare('SELECT available_copies, title FROM books WHERE id = ?').get(book_id) as {
      available_copies: number;
      title: string;
    } | undefined;

    if (!book) {
      return { error: 'Selected book not found.' };
    }

    if (book.available_copies <= 0) {
      return { error: `"${book.title}" is currently out of stock and cannot be issued.` };
    }

    // 2. Verify member exists
    const member = db.prepare('SELECT name FROM members WHERE id = ?').get(member_id);
    if (!member) {
      return { error: 'Selected member not found.' };
    }

    // 3. Prevent issuing the exact same book to the same member if they already have an unreturned copy
    const existing = db.prepare(
      'SELECT id FROM transactions WHERE book_id = ? AND member_id = ? AND return_date IS NULL'
    ).get(book_id, member_id);

    if (existing) {
      return { error: 'This member already has an active issue for this book.' };
    }

    // 4. Record transaction
    const today = new Date();
    const dueDate = new Date();
    dueDate.setDate(today.getDate() + durationDays);

    const issueDateStr = today.toISOString().split('T')[0];
    const dueDateStr = dueDate.toISOString().split('T')[0];

    // Transactional safety (manually inside database block)
    const runTransaction = db.transaction(() => {
      // Create transaction
      db.prepare(
        `INSERT INTO transactions (book_id, member_id, issue_date, due_date, return_date, fine_amount, fine_paid)
         VALUES (?, ?, ?, ?, NULL, 0.0, 0)`
      ).run(book_id, member_id, issueDateStr, dueDateStr);

      // Decrement available copies
      db.prepare('UPDATE books SET available_copies = available_copies - 1 WHERE id = ?').run(book_id);
    });

    runTransaction();

    revalidatePath('/transactions');
    revalidatePath('/books');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error issuing book:', err);
    return { error: err.message || 'Database transaction failed.' };
  }
}

export async function returnBook(transactionId: number) {
  try {
    const transaction = db.prepare(
      `SELECT book_id, due_date, return_date FROM transactions WHERE id = ?`
    ).get(transactionId) as { book_id: number; due_date: string; return_date: string | null } | undefined;

    if (!transaction) {
      return { error: 'Transaction record not found.' };
    }

    if (transaction.return_date) {
      return { error: 'Book has already been returned.' };
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const overdueDays = await getOverdueDays(transaction.due_date, todayStr);
    const fineAmount = overdueDays * FINE_RATE_PER_DAY;

    const runReturn = db.transaction(() => {
      // Update transaction status
      db.prepare(
        `UPDATE transactions SET return_date = ?, fine_amount = ? WHERE id = ?`
      ).run(todayStr, fineAmount, transactionId);

      // Increment available copies
      db.prepare('UPDATE books SET available_copies = available_copies + 1 WHERE id = ?').run(transaction.book_id);

      // Fulfill reservations automatically
      // Find the oldest pending reservation for this book
      const reservation = db.prepare(
        "SELECT id, member_id FROM reservations WHERE book_id = ? AND status = 'pending' ORDER BY reservation_date ASC LIMIT 1"
      ).get(transaction.book_id) as { id: number; member_id: number } | undefined;

      if (reservation) {
        // Automatically mark the reservation as 'fulfilled'
        // In a complex app we could send an email, but here we update status to show it is fulfilled.
        db.prepare("UPDATE reservations SET status = 'fulfilled' WHERE id = ?").run(reservation.id);
      }
    });

    runReturn();

    revalidatePath('/transactions');
    revalidatePath('/books');
    revalidatePath('/dashboard');
    revalidatePath('/reservations');
    return { success: true, fineAmount };
  } catch (err: any) {
    console.error('Error returning book:', err);
    return { error: err.message || 'Database transaction failed.' };
  }
}

export async function payFine(transactionId: number) {
  try {
    db.prepare('UPDATE transactions SET fine_paid = 1 WHERE id = ?').run(transactionId);
    revalidatePath('/transactions');
    revalidatePath('/dashboard');
    revalidatePath('/reports');
    return { success: true };
  } catch (err: any) {
    console.error('Error paying fine:', err);
    return { error: err.message || 'Database update failed.' };
  }
}
