import { buildBoardReport } from '@/lib/report';
import { currentUser, ok, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    return ok({ markdown: buildBoardReport(), generatedAt: new Date().toISOString() });
  } catch (e) {
    return serverError(e);
  }
}
