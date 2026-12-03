import { getAgent, listRunEvents } from '@/lib/store';
import { getEngine } from '@/lib/engine';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const engine = getEngine();
    const run = engine.getRun(params.id);
    if (!run) return bad('No run with that id.', 'AF-4044', 404);
    const events = listRunEvents(params.id);
    const agent = run.agentId ? getAgent(run.agentId) : null;
    return ok({
      run,
      events,
      agent: agent
        ? {
            id: agent.id,
            name: agent.name,
            model: agent.model,
            color: agent.color,
            project: agent.project,
            version: agent.version,
            specialists: agent.specialists,
            skills: agent.skills
          }
        : null
    });
  } catch (e) {
    return serverError(e);
  }
}
