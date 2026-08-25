import { getEngine } from '@/lib/engine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req) {
  const eng = getEngine();
  const b = await req.json().catch(function () { return {}; });
  let res = { ok: false, error: 'AF-4001', message: 'Unknown action' };
  if (b.kind === 'control') res = eng.control(b.id, b.action, b.actor || 'You');
  else if (b.kind === 'approval') res = eng.approval(b.id, !!b.approve);
  else if (b.kind === 'finding') res = eng.findingAction(b.id, b.act);
  else if (b.kind === 'settings') res = eng.setSettings(b.settings || {});
  else if (b.kind === 'inject') res = eng.injectFault();
  else if (b.kind === 'killall') res = eng.killAll();
  else return Response.json(res, { status: 400 });
  if (!res.ok) return Response.json(res, { status: res.error === 'AF-4044' ? 404 : 409 });
  return Response.json(res);
}
