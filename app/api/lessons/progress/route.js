import { LESSON_BY_SLUG, isLessonLocked } from '@/lib/curriculum';
import { getProgress, touchLesson } from '@/lib/store';
import { currentUser, ok, bad, serverError, unauthorized } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    return ok({ progress: getProgress(user.id), plan: user.plan });
  } catch (e) {
    return serverError(e);
  }
}

export async function POST(request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  try {
    const body = await request.json();
    const lesson = LESSON_BY_SLUG[body.slug];
    if (!lesson) return bad('No lesson with that slug.', 'AF-4044', 404);
    if (isLessonLocked(lesson, user.plan)) {
      return bad('That lesson is in the Pro flight plan. Upgrade to keep going.', 'AF-4030', 403);
    }
    const score = Math.max(0, Math.min(100, Number(body.score) || 0));
    const minutes = Math.max(0, Math.min(240, Number(body.minutes) || lesson.minutes));
    touchLesson(user.id, lesson.slug, {
      status: body.complete ? 'complete' : score > 0 ? 'complete' : 'started',
      score,
      minutes
    });
    return ok({ progress: getProgress(user.id) });
  } catch (e) {
    return serverError(e);
  }
}
