'use server';

import { db } from '../db';
import { revalidatePath } from 'next/cache';

export interface Member {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  created_at: string;
}

export interface MemberBorrowingHistory {
  transaction_id: number;
  book_id: number;
  book_title: string;
  book_author: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  fine_amount: number;
  fine_paid: number;
}

export async function getMembers(searchQuery?: string): Promise<Member[]> {
  try {
    let query = 'SELECT * FROM members WHERE 1=1';
    const params: any[] = [];

    if (searchQuery) {
      query += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
      const searchWildcard = `%${searchQuery}%`;
      params.push(searchWildcard, searchWildcard, searchWildcard);
    }

    query += ' ORDER BY name ASC';
    const members = db.prepare(query).all(...params) as Member[];
    return members;
  } catch (err) {
    console.error('Error fetching members:', err);
    return [];
  }
}

export async function getMemberById(id: number): Promise<Member | null> {
  try {
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(id) as Member | undefined;
    return member || null;
  } catch (err) {
    console.error('Error fetching member by ID:', err);
    return null;
  }
}

export async function getMemberBorrowingHistory(memberId: number): Promise<MemberBorrowingHistory[]> {
  try {
    const query = `
      SELECT 
        t.id as transaction_id,
        b.id as book_id,
        b.title as book_title,
        b.author as book_author,
        t.issue_date,
        t.due_date,
        t.return_date,
        t.fine_amount,
        t.fine_paid
      FROM transactions t
      JOIN books b ON t.book_id = b.id
      WHERE t.member_id = ?
      ORDER BY t.issue_date DESC
    `;
    const history = db.prepare(query).all(memberId) as MemberBorrowingHistory[];
    return history;
  } catch (err) {
    console.error('Error fetching member borrowing history:', err);
    return [];
  }
}

export async function addMember(prevState: any, formData: FormData) {
  const name = formData.get('name') as string;
  const email = formData.get('email') as string;
  const phone = formData.get('phone') as string;
  const address = formData.get('address') as string;

  if (!name || !email) {
    return { error: 'Name and Email are required fields.' };
  }

  try {
    // Check if email already exists
    const existing = db.prepare('SELECT id FROM members WHERE email = ?').get(email);
    if (existing) {
      return { error: 'A member with this email already exists.' };
    }

    db.prepare(
      `INSERT INTO members (name, email, phone, address)
       VALUES (?, ?, ?, ?)`
    ).run(name, email, phone || null, address || null);

    revalidatePath('/members');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error adding member:', err);
    return { error: err.message || 'Database error occurred.' };
  }
}

export async function updateMember(prevState: any, formData: FormData) {
  const idStr = formData.get('id') as string;
  const name = formData.get('name') as string;
  const email = formData.get('email') as string;
  const phone = formData.get('phone') as string;
  const address = formData.get('address') as string;

  if (!idStr || !name || !email) {
    return { error: 'ID, Name, and Email are required fields.' };
  }

  const id = parseInt(idStr, 10);

  try {
    const original = db.prepare('SELECT email FROM members WHERE id = ?').get(id) as { email: string } | undefined;
    if (!original) {
      return { error: 'Member not found.' };
    }

    // Check email uniqueness if changed
    if (email !== original.email) {
      const existing = db.prepare('SELECT id FROM members WHERE email = ?').get(email);
      if (existing) {
        return { error: 'A member with this email already exists.' };
      }
    }

    db.prepare(
      `UPDATE members 
       SET name = ?, email = ?, phone = ?, address = ?
       WHERE id = ?`
    ).run(name, email, phone || null, address || null, id);

    revalidatePath('/members');
    revalidatePath(`/members/${id}`);
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error updating member:', err);
    return { error: err.message || 'Database error occurred.' };
  }
}

export async function deleteMember(id: number) {
  try {
    // Verify member has no active (unreturned) checkouts
    const activeCheckouts = db.prepare(
      'SELECT COUNT(*) as count FROM transactions WHERE member_id = ? AND return_date IS NULL'
    ).get(id) as { count: number };

    if (activeCheckouts.count > 0) {
      return { error: 'Cannot delete member who currently has checked out books.' };
    }

    db.prepare('DELETE FROM members WHERE id = ?').run(id);

    revalidatePath('/members');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error deleting member:', err);
    return { error: err.message || 'Database error occurred.' };
  }
}

// Utility helper to assert types
function memberIdParam(id: number): number {
  return id;
}
