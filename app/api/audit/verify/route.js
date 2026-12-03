import { verifyAudit } from '@/lib/store';
import { currentUser, ok, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    return ok({ chain: verifyAudit() });
  } catch (e) {
    return serverError(e);
  }
}
