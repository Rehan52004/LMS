import { getReservations } from '@/lib/services/reservations';
import { getBooks } from '@/lib/services/books';
import { getMembers } from '@/lib/services/members';
import ReservationsClient from './ReservationsClient';

export const revalidate = 0; // Dynamic server rendering

interface PageProps {
  searchParams: Promise<{
    status?: 'pending' | 'fulfilled' | 'cancelled' | 'all';
  }>;
}

export default async function ReservationsPage({ searchParams }: PageProps) {
  const resolvedParams = await searchParams;
  const status = resolvedParams.status;

  const [reservations, books, members] = await Promise.all([
    getReservations(status),
    getBooks(),
    getMembers()
  ]);

  return (
    <ReservationsClient
      initialReservations={reservations}
      books={books}
      members={members}
    />
  );
}
