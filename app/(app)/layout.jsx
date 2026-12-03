import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getEngine } from '@/lib/engine';
import { getProgress } from '@/lib/store';
import FleetProvider from '@/components/providers/FleetProvider.client';
import Shell from '@/components/shell/Shell.client';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const snapshot = getEngine().snapshot();
  const progress = getProgress(user.id);
  return (
    <FleetProvider user={user} initialSnapshot={snapshot} progress={progress}>
      <Shell>{children}</Shell>
    </FleetProvider>
  );
}
