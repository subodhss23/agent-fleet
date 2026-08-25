import { getEngine } from '@/lib/engine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req) {
  const eng = getEngine();
  const body = await req.json().catch(function () { return {}; });
  try {
    const res = eng.spinUp(body);
    if (!res.ok) return Response.json(res, { status: 400 });
    return Response.json(res);
  } catch (e) {
    console.error('SPINUP_ERROR', e && e.message, e && e.stack);
    return Response.json({ ok: false, error: 'AF-5000', message: String(e && e.message) }, { status: 500 });
  }
}
