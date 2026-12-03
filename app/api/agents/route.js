import { createAgent, listAgents } from '@/lib/store';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    return ok({ agents: listAgents({ includeArchived: true }) });
  } catch (e) {
    return serverError(e);
  }
}

export async function POST(request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const body = await request.json();
    if (!body.name || !String(body.name).trim()) return bad('Give the agent a name first.', 'AF-3002');
    if (String(body.name).length > 64) return bad('Names max out at 64 characters.', 'AF-3003');
    const agent = createAgent(body, user.name);
    return ok({ agent });
  } catch (e) {
    if (e.code === 'AF-3002') return bad(e.message, e.code);
    return serverError(e);
  }
}
