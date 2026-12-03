import { getEngine } from '@/lib/engine';
import { toggleSchedule, verifyAudit } from '@/lib/store';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const body = await request.json();
    const kind = String(body.kind || '');
    const engine = getEngine();
    let result;

    switch (kind) {
      case 'kill':
      case 'pause':
      case 'resume':
      case 'rerun':
        result = engine.control(body.id, kind, user.name);
        break;
      case 'approve':
        result = engine.approve(body.id, true, user.name);
        break;
      case 'deny':
        result = engine.approve(body.id, false, user.name);
        break;
      case 'finding-fix':
        result = engine.findings('fix', body.id, user.name);
        break;
      case 'finding-dismiss':
        result = engine.findings('dismiss', body.id, user.name);
        break;
      case 'inject':
        result = engine.injectFault(body.id);
        break;
      case 'killall':
        result = engine.killAll(user.name);
        break;
      case 'settings':
        result = engine.updateSettings(body.patch || {}, user.name);
        break;
      case 'schedule-toggle': {
        const schedule = toggleSchedule(body.id);
        result = schedule ? { ok: true, schedule } : { ok: false, error: 'AF-4044', message: 'No schedule with that id.' };
        break;
      }
      case 'verify-chain': {
        const audit = verifyAudit();
        result = { ok: true, audit };
        break;
      }
      default:
        return bad('Unknown action. The engine only takes documented commands.', 'AF-4009');
    }

    if (!result || result.ok === false) {
      return bad((result && result.message) || 'That action did not stick.', (result && result.error) || 'AF-4009');
    }
    return ok(result);
  } catch (e) {
    return serverError(e);
  }
}
