import { notFound } from 'next/navigation';
import LessonReader from '@/components/academy/LessonReader.client';
import { getLesson, getModule, lessonNeighbors } from '@/lib/curriculum';
import { getSessionUser } from '@/lib/auth';
import { getProgress } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const lesson = getLesson(params.slug);
  return { title: (lesson ? lesson.title : 'Lesson') + ' — Agent Fleet Flight School' };
}

export default async function LessonPage({ params }) {
  const lesson = getLesson(params.slug);
  if (!lesson) notFound();
  const user = await getSessionUser();
  const progress = user ? getProgress(user.id) : {};
  const mod = getModule(lesson.module);
  const neighbors = lessonNeighbors(lesson.slug);
  return (
    <LessonReader
      lesson={lesson}
      module={mod}
      neighbors={{ prev: neighbors.prev ? { slug: neighbors.prev.slug, title: neighbors.prev.title } : null, next: neighbors.next ? { slug: neighbors.next.slug, title: neighbors.next.title } : null }}
      progressEntry={progress[lesson.slug] || null}
    />
  );
}
