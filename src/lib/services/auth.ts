'use server';

import { db } from '../db';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export interface UserSession {
  username: string;
  role: string;
}

export async function login(prevState: any, formData: FormData) {
  const username = formData.get('username') as string;
  const password = formData.get('password') as string;

  if (!username || !password) {
    return { error: 'Please enter both username and password.' };
  }

  try {
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as {
      username: string;
      password_hash: string;
      role: string;
    } | undefined;

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return { error: 'Invalid username or password.' };
    }

    const sessionData: UserSession = {
      username: user.username,
      role: user.role || 'librarian',
    };

    const cookieStore = await cookies();
    cookieStore.set('library_session', JSON.stringify(sessionData), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24, // 1 day
      path: '/',
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return { error: 'An unexpected database error occurred.' };
  }

  // Next.js redirect must be called outside try-catch
  redirect('/dashboard');
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete('library_session');
  redirect('/login');
}

export async function getCurrentUser(): Promise<UserSession | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('library_session');
  if (!sessionCookie) return null;

  try {
    return JSON.parse(sessionCookie.value) as UserSession;
  } catch {
    return null;
  }
}
