import { getBooks, getCategories } from '@/lib/services/books';
import { getMembers } from '@/lib/services/members';
import BooksClient from './BooksClient';

export const revalidate = 0; // Ensure dynamic server rendering

interface PageProps {
  searchParams: Promise<{
    search?: string;
    category?: string;
    availability?: string;
  }>;
}

export default async function BooksPage({ searchParams }: PageProps) {
  // Resolve params for Next.js 15 compatibility
  const resolvedParams = await searchParams;
  const search = resolvedParams.search;
  const category = resolvedParams.category;
  const availability = resolvedParams.availability;

  const [books, categories, members] = await Promise.all([
    getBooks(search, category, availability),
    getCategories(),
    getMembers()
  ]);

  return (
    <BooksClient 
      initialBooks={books} 
      categories={categories} 
      members={members} 
    />
  );
}
