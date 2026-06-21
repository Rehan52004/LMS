'use server';

import { db } from '../db';
import { revalidatePath } from 'next/cache';

export interface Reservation {
  id: number;
  book_id: number;
  book_title: string;
  book_author: string;
  member_id: number;
  member_name: string;
  member_email: string;
  reservation_date: string;
  status: 'pending' | 'fulfilled' | 'cancelled';
}

export async function getReservations(status?: 'pending' | 'fulfilled' | 'cancelled' | 'all'): Promise<Reservation[]> {
  try {
    let query = `
      SELECT 
        r.id,
        r.book_id,
        b.title as book_title,
        b.author as book_author,
        r.member_id,
        m.name as member_name,
        m.email as member_email,
        r.reservation_date,
        r.status
      FROM reservations r
      JOIN books b ON r.book_id = b.id
      JOIN members m ON r.member_id = m.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status && status !== 'all') {
      query += ' AND r.status = ?';
      params.push(status);
    }

    query += ' ORDER BY r.reservation_date DESC';
    const reservations = db.prepare(query).all(...params) as Reservation[];
    return reservations;
  } catch (err) {
    console.error('Error fetching reservations:', err);
    return [];
  }
}

export async function createReservation(prevState: any, formData: FormData) {
  const bookIdStr = formData.get('book_id') as string;
  const memberIdStr = formData.get('member_id') as string;

  if (!bookIdStr || !memberIdStr) {
    return { error: 'Please select both a book and a member.' };
  }

  const book_id = parseInt(bookIdStr, 10);
  const member_id = parseInt(memberIdStr, 10);

  try {
    // 1. Verify book and member exist
    const book = db.prepare('SELECT title, available_copies FROM books WHERE id = ?').get(book_id) as {
      title: string;
      available_copies: number;
    } | undefined;

    if (!book) {
      return { error: 'Selected book not found.' };
    }

    const member = db.prepare('SELECT name FROM members WHERE id = ?').get(member_id);
    if (!member) {
      return { error: 'Selected member not found.' };
    }

    // 2. Prevent reserving if book has available copies (recommend checking out instead)
    if (book.available_copies > 0) {
      return { error: `"${book.title}" is currently available. You can issue it directly instead of reserving.` };
    }

    // 3. Check for existing active reservation for the same book and member
    const existingReservation = db.prepare(
      'SELECT id FROM reservations WHERE book_id = ? AND member_id = ? AND status = "pending"'
    ).get(book_id, member_id);

    if (existingReservation) {
      return { error: 'This member already has a pending reservation for this book.' };
    }

    // 4. Check if member already has this book checked out
    const existingCheckout = db.prepare(
      'SELECT id FROM transactions WHERE book_id = ? AND member_id = ? AND return_date IS NULL'
    ).get(book_id, member_id);

    if (existingCheckout) {
      return { error: 'This member currently has this book checked out.' };
    }

    // 5. Insert reservation
    db.prepare('INSERT INTO reservations (book_id, member_id, status) VALUES (?, ?, "pending")').run(
      book_id,
      member_id
    );

    revalidatePath('/reservations');
    revalidatePath('/books');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error reserving book:', err);
    return { error: err.message || 'Database insert failed.' };
  }
}

export async function cancelReservation(id: number) {
  try {
    db.prepare('UPDATE reservations SET status = "cancelled" WHERE id = ?').run(id);
    revalidatePath('/reservations');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error cancelling reservation:', err);
    return { error: err.message || 'Database update failed.' };
  }
}
