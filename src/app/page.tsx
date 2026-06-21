import { getCurrentUser } from '@/lib/services/auth';
import { redirect } from 'next/navigation';

export default async function IndexPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/dashboard');
  } else {
    redirect('/login');
  }
}
