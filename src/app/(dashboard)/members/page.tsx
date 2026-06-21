import { getMembers } from '@/lib/services/members';
import MembersClient from './MembersClient';

export const revalidate = 0; // Dynamic server rendering

interface PageProps {
  searchParams: Promise<{
    search?: string;
  }>;
}

export default async function MembersPage({ searchParams }: PageProps) {
  const resolvedParams = await searchParams;
  const search = resolvedParams.search;

  const members = await getMembers(search);

  return (
    <MembersClient initialMembers={members} />
  );
}
