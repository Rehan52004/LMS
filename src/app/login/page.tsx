'use client';

import { useState } from 'react';
import { login } from '@/lib/services/auth';
import styles from './login.module.css';

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const result = await login(null, formData);

    if (result && result.error) {
      setError(result.error);
      setLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.loginCard}>
        <div className={styles.header}>
          <div className={styles.logoIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m16 6 4 14H4L8 6Z"/><path d="M12 2v4"/></svg>
          </div>
          <h1 className={styles.title}>AuraLibrary</h1>
          <p className={styles.subtitle}>Sign in to manage your library</p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {error && (
            <div className={styles.errorBox}>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
              <span>{error}</span>
            </div>
          )}

          <div className={styles.inputGroup}>
            <label htmlFor="username" className={styles.label}>Username</label>
            <input
              id="username"
              name="username"
              type="text"
              required
              placeholder="Enter your username"
              className="input-field"
              autoComplete="username"
            />
          </div>

          <div className={styles.inputGroup}>
            <label htmlFor="password" className={styles.label}>Password</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              placeholder="Enter your password"
              className="input-field"
              autoComplete="current-password"
            />
          </div>

          <button type="submit" disabled={loading} className="glow-btn" style={{ marginTop: '0.5rem' }}>
            <span className="buttonContent">
              {loading && <span className="spinner" aria-hidden="true" />}
              {loading ? 'Signing In' : 'Sign In'}
            </span>
          </button>
        </form>

        <div className={styles.infoBox}>
          <div className={styles.infoTitle}>Demo Credentials</div>
          <div>Username: <code className={styles.inlineCode}>admin</code></div>
          <div>Password: <code className={styles.inlineCode}>admin123</code></div>
        </div>
      </div>
    </div>
  );
}
