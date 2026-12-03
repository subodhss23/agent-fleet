'use client';

import Link from 'next/link';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel } from '@/components/ui/Primitives';
import { ProgressRing } from '@/components/ui/charts';
import Icon from '@/components/ui/Icons';
import { MODULES, LESSONS, lessonsInModule, moduleProgress, isLessonLocked, TOTAL_MINUTES } from '@/lib/curriculum';
import { timeAgo } from '@/lib/format';

export default function AcademyPage() {
  const { progress, plan, openPro } = useFleet();
  const done = LESSONS.filter((l) => progress?.[l.slug]?.status === 'complete');
  const started = LESSONS.filter((l) => progress?.[l.slug]?.status === 'started');
  const pct = Math.round((done.length / LESSONS.length) * 100);
  const next = LESSONS.find((l) => progress?.[l.slug]?.status !== 'complete') || LESSONS[0];
  const nextLocked = isLessonLocked(next, plan);
  const minutesLogged = Object.values(progress || {}).reduce((s, p) => s + (p.minutes || 0), 0);

  return (
    <div className="page">
      <PageHead
        eyebrow="Flight school · twelve lessons, four modules"
        title={
          <>
            Learn the loop. Then <em>break it on purpose.</em>
          </>
        }
        lede="No “10x your prompts” nonsense. The mechanics of an agent, the context budget, the guardrails that hold, the evals that tell the truth. Drills put you inside the product."
        actions={
          <>
            <Link href={nextLocked ? '/academy/' + next.slug : '/academy/' + next.slug} className="btn btn-primary">
              <Icon name="play" size={13} /> {done.length ? 'Continue' : 'Start lesson 1'}
            </Link>
            <Link href="/playground" className="btn btn-ghost">
              <Icon name="playground" size={14} /> Open wind tunnel
            </Link>
          </>
        }
      />

      <div className="academy-hero">
        <div className="academy-hero-main">
          <div className="eyebrow">Next up · {next.minutes} min</div>
          <h2>{next.title}</h2>
          <p>{next.objective}</p>
          <div className="academy-hero-cta">
            <Link href={'/academy/' + next.slug} className="btn btn-primary">
              {nextLocked ? 'Preview the lesson' : done.length ? 'Pick up where you left off' : 'Begin the flight plan'}
              <Icon name="arrowRight" size={13} />
            </Link>
            <span className="footnote" style={{ alignSelf: 'center' }}>
              {MODULES.find((m) => m.id === next.module)?.title} · lesson {next.number} of 12
            </span>
          </div>
        </div>
        <div className="academy-stat">
          <ProgressRing value={pct} size={96}>
            <div className="ring-label">
              <b>{pct}%</b>
              <span>logged</span>
            </div>
          </ProgressRing>
          <div className="academy-stat-list">
            <div className="academy-stat-row">
              <span>Lessons complete</span>
              <b>
                {done.length}/{LESSONS.length}
              </b>
            </div>
            <div className="academy-stat-row">
              <span>In progress</span>
              <b>{started.length}</b>
            </div>
            <div className="academy-stat-row">
              <span>Minutes invested</span>
              <b>{minutesLogged} / {TOTAL_MINUTES}</b>
            </div>
            <div className="academy-stat-row">
              <span>Plan</span>
              <b style={{ color: plan === 'pro' ? 'var(--signal)' : 'var(--ink-2)' }}>{plan === 'pro' ? 'FLEET PRO' : 'RECRUIT'}</b>
            </div>
          </div>
        </div>
      </div>

      {plan !== 'pro' && (
        <div className="notice" style={{ marginBottom: 16, marginTop: 4, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <Icon name="lock" size={15} style={{ color: 'var(--amber)' }} />
          <span style={{ flex: 1 }}>
            <b>Three lessons are free.</b> The other nine — context engineering, evals, incidents, orchestration, shipping — are in Fleet Pro.
          </span>
          <button className="btn btn-sm" onClick={() => openPro('The full academy is part of Fleet Pro.')}>
            Unlock the rest — $24/mo
          </button>
        </div>
      )}

      {MODULES.map((mod) => {
        const mp = moduleProgress(mod.id, done.map((l) => l.slug));
        const list = lessonsInModule(mod.id);
        return (
          <div className="module" key={mod.id}>
            <div className="module-head">
              <span className="module-num">{mod.number}</span>
              <div>
                <h3>{mod.title}</h3>
                <p>{mod.blurb}</p>
              </div>
              <div className="module-progress">
                <span>
                  {mp.done}/{mp.total}
                </span>
                <div className="bar">
                  <i style={{ width: Math.max(2, mp.pct) + '%' }} />
                </div>
              </div>
            </div>
            {list.map((lesson) => {
              const state = progress?.[lesson.slug];
              const locked = isLessonLocked(lesson, plan);
              return (
                <Link className="lesson-row" href={'/academy/' + lesson.slug} key={lesson.slug}>
                  <span className={'lesson-dot' + (state?.status === 'complete' ? ' done' : state?.status === 'started' ? ' started' : '')}>
                    {state?.status === 'complete' ? '✓' : ''}
                  </span>
                  <span className="lesson-num">{String(lesson.number).padStart(2, '0')}</span>
                  <div className="lesson-main">
                    <div className="lesson-title">
                      {lesson.title}
                      {locked && (
                        <span className="lock-pill">
                          <Icon name="lock" size={8} /> PRO
                        </span>
                      )}
                    </div>
                    <div className="lesson-sub">{lesson.kicker}</div>
                  </div>
                  {state?.status === 'complete' && <span className="footnote" style={{ color: 'var(--mint)' }}>logged {timeAgo(state.updatedAt)}</span>}
                  <span className="lesson-duration">{lesson.minutes} MIN</span>
                  <Icon name="chevronRight" size={13} style={{ color: 'var(--ink-4)' }} />
                </Link>
              );
            })}
          </div>
        );
      })}

      <div className="grid-2" style={{ marginTop: 20 }}>
        <Panel title="How the drills work" icon="target">
          <p style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
            Every module ends somewhere real: the Studio, the wind tunnel, the black box. You will compile a prompt, break it on purpose, read the
            flight recorder, kill a runaway and roll a version back. Reading about agents is not the same as flying one.
          </p>
          <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <Link href="/agents/new" className="btn btn-sm">
              Open the Studio
            </Link>
            <Link href="/playground" className="btn btn-sm">
              Wind tunnel
            </Link>
            <Link href="/runs" className="btn btn-sm">
              Black box
            </Link>
          </div>
        </Panel>
        <Panel title="The honest promise" icon="shield">
          <p style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
            You will not ship a perfect agent after twelve lessons. You will know how to measure one, how to kill one, and how to tell the difference
            between a model problem and a prompt problem. That is most of the job.
          </p>
          <div className="footnote" style={{ marginTop: 12 }}>
            Lessons are written by the same people who built the console — opinions included, citations not required.
          </div>
        </Panel>
      </div>
    </div>
  );
}
