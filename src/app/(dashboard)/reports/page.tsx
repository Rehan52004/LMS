import { getTransactions } from '@/lib/services/transactions';
import { getPopularBooks } from '@/lib/services/reports';
import ReportsClient from './ReportsClient';

export const revalidate = 0; // Dynamic server rendering

export default async function ReportsPage() {
  const [transactions, popularBooks] = await Promise.all([
    getTransactions('all'),
    getPopularBooks(50)
  ]);

  return (
    <ReportsClient 
      transactions={transactions}
      popularBooks={popularBooks}
    />
  );
}
