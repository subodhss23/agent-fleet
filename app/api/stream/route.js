import { getEngine } from '@/lib/engine';
import { currentUser, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const engine = getEngine();
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (payload, raw) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(raw ? payload : 'data: ' + JSON.stringify(payload) + '\n\n'));
        } catch (e) {
          closed = true;
        }
      };
      send(engine.snapshot());
      const unsubscribe = engine.subscribe((snap) => send(snap));
      const heartbeat = setInterval(() => send(': heartbeat\n\n', true), 15000);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch (e) {
          /* already closed */
        }
      };
      request.signal.addEventListener('abort', cleanup);
    },
    cancel() {
      cleanup();
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  });
}
