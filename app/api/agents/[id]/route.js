import { archiveAgent, getAgent, listVersions, updateAgent } from '@/lib/store';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const agent = getAgent(params.id);
    if (!agent) return bad('No agent with that id. It may have been archived.', 'AF-4044', 404);
    return ok({ agent, versions: listVersions(agent.id) });
  } catch (e) {
    return serverError(e);
  }
}

export async function PATCH(request, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const body = await request.json();
    const existing = getAgent(params.id);
    if (!existing) return bad('No agent with that id.', 'AF-4044', 404);
    // Archive/restore is a single-field operation. A full Studio save also carries
    // `status`, so only treat status as a toggle when nothing else is being updated.
    const meaningful = Object.keys(body).filter((k) => k !== 'note');
    if (meaningful.length === 1 && (body.status === 'archived' || body.status === 'active')) {
      const agent = archiveAgent(params.id, body.status === 'archived', user.name);
      return ok({ agent, changed: true, archived: body.status === 'archived' });
    }
    const result = updateAgent(params.id, body, user.name);
    if (!result) return bad('No agent with that id.', 'AF-4044', 404);
    return ok({ agent: result.agent, changed: result.changed, version: result.version });
  } catch (e) {
    return serverError(e);
  }
}

export async function DELETE(request, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const agent = archiveAgent(params.id, true, user.name);
    if (!agent) return bad('No agent with that id.', 'AF-4044', 404);
    return ok({ agent });
  } catch (e) {
    return serverError(e);
  }
}
