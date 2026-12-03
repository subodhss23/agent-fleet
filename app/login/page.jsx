import { redirect } from 'next/navigation';
import { getSessionUser, googleConfigured } from '@/lib/auth';
import LoginForm from '@/components/auth/LoginForm.client';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Sign in — Agent Fleet'
};

export default async function LoginPage({ searchParams }) {
  const user = await getSessionUser();
  if (user) redirect('/deck');
  const params = searchParams || {};
  const google = googleConfigured();
  const demoEnabled = !google || process.env.ALLOW_DEMO_LOGIN === '1';
  return <LoginForm googleEnabled={google} demoEnabled={demoEnabled} error={params.error || null} />;
}
