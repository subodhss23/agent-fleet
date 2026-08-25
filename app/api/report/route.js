import { getEngine } from '@/lib/engine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const eng = getEngine();
  return Response.json({
    md: eng.reportMd(),
    stamp: 'W34 · generated ' + new Date().toLocaleString()
  });
}
