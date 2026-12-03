import SettingsClient from '@/components/ops/Settings.client';
import { googleConfigured } from '@/lib/auth';
import { billingConfigured } from '@/lib/billing';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Settings — Agent Fleet' };

export default function SettingsPage() {
  return (
    <SettingsClient
      integrations={{
        google: googleConfigured(),
        stripe: billingConfigured(),
        posthog: Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY),
        authSecret: Boolean(process.env.AUTH_SECRET)
      }}
    />
  );
}
