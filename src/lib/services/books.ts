'use server';

import { db } from '../db';
import { revalidatePath } from 'next/cache';

export interface Book {
  id: number;
  title: string;
  author: string;
  isbn: string;
  category: string;
  total_copies: number;
  available_copies: number;
  description: string | null;
  cover_url: string | null;
}

export async function getBooks(
  searchQuery?: string,
  category?: string,
  availability?: string
): Promise<Book[]> {
  try {
    let query = 'SELECT * FROM books WHERE 1=1';
    const params: any[] = [];

    if (searchQuery) {
      query += ' AND (title LIKE ? OR author LIKE ? OR isbn LIKE ?)';
      const searchWildcard = `%${searchQuery}%`;
      params.push(searchWildcard, searchWildcard, searchWildcard);
    }

    if (category && category !== 'All') {
      query += ' AND category = ?';
      params.push(category);
    }

    if (availability === 'available') {
      query += ' AND available_copies > 0';
    } else if (availability === 'unavailable') {
      query += ' AND available_copies = 0';
    }

    query += ' ORDER BY title ASC';
    const books = db.prepare(query).all(...params) as Book[];
    return books;
  } catch (err) {
    console.error('Error fetching books:', err);
    return [];
  }
}

export async function getBookById(id: number): Promise<Book | null> {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as Book | undefined;
    return book || null;
  } catch (err) {
    console.error('Error fetching book by ID:', err);
    return null;
  }
}

export async function getCategories(): Promise<string[]> {
  try {
    const rows = db.prepare('SELECT DISTINCT category FROM books ORDER BY category ASC').all() as { category: string }[];
    return rows.map(r => r.category);
  } catch (err) {
    console.error('Error fetching categories:', err);
    return [];
  }
}

export async function addBook(prevState: any, formData: FormData) {
  const title = formData.get('title') as string;
  const author = formData.get('author') as string;
  const isbn = formData.get('isbn') as string;
  const category = formData.get('category') as string;
  const totalCopiesStr = formData.get('total_copies') as string;
  const description = formData.get('description') as string;
  const coverUrl = formData.get('cover_url') as string;

  if (!title || !author || !isbn || !category || !totalCopiesStr) {
    return { error: 'Please fill in all required fields.' };
  }

  const total_copies = parseInt(totalCopiesStr, 10);
  if (isNaN(total_copies) || total_copies < 0) {
    return { error: 'Total copies must be a non-negative number.' };
  }

  try {
    // Check if ISBN already exists
    const existing = db.prepare('SELECT id FROM books WHERE isbn = ?').get(isbn);
    if (existing) {
      return { error: 'A book with this ISBN already exists.' };
    }

    db.prepare(
      `INSERT INTO books (title, author, isbn, category, total_copies, available_copies, description, cover_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(title, author, isbn, category, total_copies, total_copies, description || null, coverUrl || null);

    revalidatePath('/books');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error adding book:', err);
    return { error: err.message || 'Database error occurred.' };
  }
}

export async function updateBook(prevState: any, formData: FormData) {
  const idStr = formData.get('id') as string;
  const title = formData.get('title') as string;
  const author = formData.get('author') as string;
  const isbn = formData.get('isbn') as string;
  const category = formData.get('category') as string;
  const totalCopiesStr = formData.get('total_copies') as string;
  const description = formData.get('description') as string;
  const coverUrl = formData.get('cover_url') as string;

  if (!idStr || !title || !author || !isbn || !category || !totalCopiesStr) {
    return { error: 'Please fill in all required fields.' };
  }

  const id = parseInt(idStr, 10);
  const total_copies = parseInt(totalCopiesStr, 10);
  if (isNaN(total_copies) || total_copies < 0) {
    return { error: 'Total copies must be a non-negative number.' };
  }

  try {
    // Fetch original book to adjust available_copies correctly
    const original = db.prepare('SELECT total_copies, available_copies, isbn FROM books WHERE id = ?').get(id) as {
      total_copies: number;
      available_copies: number;
      isbn: string;
    } | undefined;

    if (!original) {
      return { error: 'Book not found.' };
    }

    // Check ISBN uniqueness if changed
    if (isbn !== original.isbn) {
      const existing = db.prepare('SELECT id FROM books WHERE isbn = ?').get(isbn);
      if (existing) {
        return { error: 'A book with this ISBN already exists.' };
      }
    }

    // Calculate how many books are currently issued
    const issuedCopies = original.total_copies - original.available_copies;
    if (total_copies < issuedCopies) {
      return {
        error: `Cannot reduce total copies below the number of currently checked out copies (${issuedCopies}).`
      };
    }

    const available_copies = total_copies - issuedCopies;

    db.prepare(
      `UPDATE books 
       SET title = ?, author = ?, isbn = ?, category = ?, total_copies = ?, available_copies = ?, description = ?, cover_url = ?
       WHERE id = ?`
    ).run(title, author, isbn, category, total_copies, available_copies, description || null, coverUrl || null, id);

    revalidatePath('/books');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error updating book:', err);
    return { error: err.message || 'Database error occurred.' };
  }
}

export async function deleteBook(id: number) {
  try {
    // Verify book is not currently issued
    const original = db.prepare('SELECT total_copies, available_copies FROM books WHERE id = ?').get(id) as {
      total_copies: number;
      available_copies: number;
    } | undefined;

    if (!original) {
      return { error: 'Book not found.' };
    }

    if (original.total_copies !== original.available_copies) {
      return { error: 'Cannot delete a book that is currently checked out.' };
    }

    db.prepare('DELETE FROM books WHERE id = ?').run(id);

    revalidatePath('/books');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (err: any) {
    console.error('Error deleting book:', err);
    return { error: err.message || 'Database error occurred.' };
  }
}
