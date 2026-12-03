import { getAnalytics, listAgents } from '@/lib/store';
import { projectBudgets } from '@/lib/report';
import { currentUser, ok, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    return ok({ analytics: getAnalytics(), budgets: projectBudgets(), agents: listAgents() });
  } catch (e) {
    return serverError(e);
  }
}
