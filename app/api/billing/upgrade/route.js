import { startCheckout } from '@/lib/billing';
import { publicOrigin } from '@/lib/http';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    if (user.plan === 'pro' || user.plan === 'team') return ok({ plan: user.plan, already: true });
    const origin = publicOrigin(request);
    const result = await startCheckout(user, origin);
    if (!result.ok) return bad(result.error || 'Checkout failed.', 'AF-4021');
    if (result.url) return ok({ url: result.url });
    return ok({ plan: 'pro', demo: true });
  } catch (e) {
    return serverError(e);
  }
}
