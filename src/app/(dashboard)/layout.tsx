import { getCurrentUser } from '@/lib/services/auth';
import { redirect } from 'next/navigation';
import Sidebar from './Sidebar';
import styles from './dashboard.module.css';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className={styles.container}>
      <Sidebar user={user} />
      <main className={styles.mainContent}>
        {children}
      </main>
    </div>
  );
}
