import { listRuns } from '@/lib/store';
import { currentUser, ok, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const url = new URL(request.url);
    const runs = listRuns({
      limit: Number(url.searchParams.get('limit') || 200),
      status: url.searchParams.get('status') || undefined,
      mode: url.searchParams.get('mode') || undefined,
      agentId: url.searchParams.get('agentId') || undefined
    });
    return ok({ runs });
  } catch (e) {
    return serverError(e);
  }
}
