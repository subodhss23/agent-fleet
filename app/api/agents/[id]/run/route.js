import { getAgent } from '@/lib/store';
import { getEngine } from '@/lib/engine';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const body = await request.json();
    const agent = getAgent(params.id);
    if (!agent) return bad('No agent with that id.', 'AF-4044', 404);
    if (agent.status === 'archived') return bad('That agent is archived. Restore it before flying.', 'AF-4020');
    const task = String(body.task || '').trim();
    if (!task) return bad('A run needs a task. Give it one job.', 'AF-3004');
    const result = getEngine().startRun({
      agentId: agent.id,
      task,
      mode: body.mode === 'playground' ? 'playground' : 'live',
      trigger: body.trigger || 'manual',
      actor: user.name,
      playground: body.mode === 'playground'
    });
    if (!result.ok) return bad(result.message, result.error);
    return ok({ run: result.run, gated: result.gated, estimate: { cost: result.estimate?.cost, inputTokens: result.estimate?.inputTokens, outputTokens: result.estimate?.outputTokens } });
  } catch (e) {
    return serverError(e);
  }
}
