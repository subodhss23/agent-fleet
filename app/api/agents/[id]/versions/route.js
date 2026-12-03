import { getAgent, listVersions, restoreVersion } from '@/lib/store';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const agent = getAgent(params.id);
    if (!agent) return bad('No agent with that id.', 'AF-4044', 404);
    return ok({ versions: listVersions(agent.id) });
  } catch (e) {
    return serverError(e);
  }
}

export async function POST(request, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const body = await request.json();
    if (!body.version) return bad('Which version should I restore?', 'AF-3005');
    const agent = getAgent(params.id);
    if (!agent) return bad('No agent with that id.', 'AF-4044', 404);
    const result = restoreVersion(params.id, Number(body.version), user.name);
    if (!result) return bad('No version with that number.', 'AF-4044', 404);
    return ok({ agent: result.agent, version: result.version });
  } catch (e) {
    return serverError(e);
  }
}
