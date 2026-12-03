import { duplicateAgent } from '@/lib/store';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const agent = duplicateAgent(params.id, user.name);
    if (!agent) return bad('No agent with that id.', 'AF-4044', 404);
    return ok({ agent });
  } catch (e) {
    return serverError(e);
  }
}
