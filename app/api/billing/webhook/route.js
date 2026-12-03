import crypto from 'node:crypto';
import { findUserByEmail, setPlan, upsertUser } from '@/lib/store';
import { appendAudit } from '@/lib/audit';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function verifySignature(header, rawBody, secret) {
  if (!header) return false;
  const parts = {};
  for (const pair of header.split(',')) {
    const [k, v] = pair.split('=');
    if (k && v) parts[k] = v;
  }
  if (!parts.t || !parts.v1) return false;
  const expected = crypto.createHmac('sha256', secret).update(parts.t + '.' + rawBody).digest('hex');
  const given = parts.v1;
  if (given.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  } catch (e) {
    return false;
  }
}

// Stripe sends the raw body; do not request.json() before verifying.
export async function POST(request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json({ ok: false, error: 'AF-4022', message: 'Stripe webhook is not configured on this deployment.' }, { status: 503 });
  }
  const raw = await request.text();
  if (!verifySignature(request.headers.get('stripe-signature'), raw, secret)) {
    return Response.json({ ok: false, error: 'AF-4023', message: 'Invalid Stripe signature.' }, { status: 400 });
  }
  let event;
  try {
    event = JSON.parse(raw);
  } catch (e) {
    return Response.json({ ok: false, error: 'AF-4024', message: 'Malformed event.' }, { status: 400 });
  }
  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data && event.data.object ? event.data.object : {};
      const email = session.customer_email || (session.customer_details && session.customer_details.email);
      if (email) {
        let user = findUserByEmail(email);
        if (!user) {
          user = upsertUser({ email, name: (session.customer_details && session.customer_details.name) || email.split('@')[0], plan: 'pro' });
        } else {
          setPlan(user.id, 'pro');
        }
        appendAudit(getDb(), {
          actor: 'stripe',
          action: 'billing.upgrade',
          target: email,
          meta: { session: session.id, amount: session.amount_total, currency: session.currency }
        });
      }
    }
    return Response.json({ received: true });
  } catch (e) {
    console.error('AF Stripe webhook failed', e);
    return Response.json({ ok: false, error: 'AF-4025', message: 'Could not apply the event.' }, { status: 500 });
  }
}
