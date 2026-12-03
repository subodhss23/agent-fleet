import AuditClient from '@/components/ops/Audit.client';
import { listAudit, verifyAudit } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Audit log — Agent Fleet' };

export default function AuditPage() {
  return <AuditClient rows={listAudit(200)} chain={verifyAudit()} />;
}
