// Product analytics. PostHog loads only when a public key is configured;
// every call is a no-op in local/demo mode so nothing breaks offline.

export function capture(event, properties) {
  if (typeof window === 'undefined') return;
  const ph = window.posthog;
  if (!ph || typeof ph.capture !== 'function') return;
  try {
    ph.capture(event, properties || {});
  } catch (e) {
    /* analytics must never break the app */
  }
}

export function identify(user) {
  if (typeof window === 'undefined') return;
  const ph = window.posthog;
  if (!ph || typeof ph.identify !== 'function' || !user) return;
  try {
    ph.identify(user.id, { email: user.email, plan: user.plan });
  } catch (e) {
    /* noop */
  }
}

export const ANALYTICS_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || '';
