import { getEngine } from '@/lib/engine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req) {
  const eng = getEngine();
  const enc = new TextEncoder();
  let unsub = function () {};
  const stream = new ReadableStream({
    start(controller) {
      const send = function (obj) {
        try { controller.enqueue(enc.encode('data: ' + JSON.stringify(obj) + '\n\n')); } catch (e) {}
      };
      send({ t: 'hello', snap: eng.snapshot() });
      unsub = eng.subscribe(send);
      const hb = setInterval(function () {
        try { controller.enqueue(enc.encode(': heartbeat\n\n')); } catch (e) {}
      }, 15000);
      req.signal.addEventListener('abort', function () {
        clearInterval(hb);
        unsub();
        try { controller.close(); } catch (e) {}
      });
    }
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    }
  });
}
