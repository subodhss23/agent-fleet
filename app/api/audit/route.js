import { getEngine } from '@/lib/engine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function hash8(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ('00000000' + ((h >>> 0).toString(16))).slice(-8);
}

export async function GET() {
  const eng = getEngine();
  const rows = eng.auditRows().map(function (r, i) {
    return { ts: r.ts, actor: r.actor, action: r.action, target: r.target, hash: hash8('audit' + i) + hash8('chain' + i) };
  });
  return Response.json({ rows: rows });
}
