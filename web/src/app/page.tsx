import { redirect } from 'next/navigation';
import { useAuth } from '@/lib/auth';

export default function Home() {
  return redirect('/dashboard');
}

