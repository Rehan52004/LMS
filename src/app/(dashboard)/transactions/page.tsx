import { getTransactions } from '@/lib/services/transactions';
import { getBooks } from '@/lib/services/books';
import { getMembers } from '@/lib/services/members';
import TransactionsClient from './TransactionsClient';

export const revalidate = 0; // Dynamic server rendering

interface PageProps {
  searchParams: Promise<{
    search?: string;
    status?: 'active' | 'returned' | 'overdue' | 'all';
  }>;
}

export default async function TransactionsPage({ searchParams }: PageProps) {
  const resolvedParams = await searchParams;
  const search = resolvedParams.search;
  const status = resolvedParams.status;

  const [transactions, books, members] = await Promise.all([
    getTransactions(status, search),
    getBooks(),
    getMembers()
  ]);

  return (
    <TransactionsClient
      initialTransactions={transactions}
      books={books}
      members={members}
    />
  );
}
