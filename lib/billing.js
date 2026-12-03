// Billing. Real Stripe Checkout when keys are present; instant demo upgrade otherwise.

import { setPlan } from './store';

export function billingConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);
}

export async function startCheckout(user, origin) {
  if (!billingConfigured()) {
    setPlan(user.id, 'pro');
    return { ok: true, demo: true, plan: 'pro' };
  }
  const body = new URLSearchParams();
  body.set('mode', 'subscription');
  body.set('line_items[0][price]', process.env.STRIPE_PRICE_ID);
  body.set('line_items[0][quantity]', '1');
  body.set('customer_email', user.email);
  body.set('client_reference_id', user.id);
  body.set('success_url', origin + '/settings?upgraded=1');
  body.set('cancel_url', origin + '/academy?cancelled=1');
  body.set('allow_promotion_codes', 'true');
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body
  });
  const json = await response.json();
  if (!response.ok) {
    return { ok: false, error: json.error?.message || 'Stripe refused the checkout session.' };
  }
  return { ok: true, url: json.url };
}
