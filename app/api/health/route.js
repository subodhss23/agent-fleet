export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Unauthenticated liveness probe. Intentionally boring: no config, no data.
export async function GET() {
  return Response.json(
    {
      ok: true,
      app: 'agent-fleet',
      version: '2.0.0',
      uptime: Math.round(process.uptime()),
      now: new Date().toISOString()
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
