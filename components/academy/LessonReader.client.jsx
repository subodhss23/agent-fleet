'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useFleet } from '@/components/providers/FleetProvider.client';
import Icon from '@/components/ui/Icons';
import { isLessonLocked } from '@/lib/curriculum';

export default function LessonReader({ lesson, module: mod, neighbors, progressEntry }) {
  const { plan, progress, markLesson, openPro, pushToast } = useFleet();
  const locked = isLessonLocked(lesson, plan);
  const current = progress?.[lesson.slug] || progressEntry;
  const completed = current?.status === 'complete';
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [justLogged, setJustLogged] = useState(false);

  useEffect(() => {
    setAnswers({});
    setJustLogged(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [lesson.slug]);

  const score = useMemo(() => {
    if (!lesson.checkpoint) return 100;
    const correct = lesson.checkpoint.reduce((s, q, i) => (answers[i] === q.answer ? s + 1 : s), 0);
    return Math.round((correct / lesson.checkpoint.length) * 100);
  }, [answers, lesson.checkpoint]);

  const answeredAll = lesson.checkpoint ? Object.keys(answers).length === lesson.checkpoint.length : true;

  async function logLesson() {
    setSubmitting(true);
    const ok = await markLesson(lesson.slug, score, lesson.minutes);
    setSubmitting(false);
    if (ok) setJustLogged(true);
  }

  return (
    <div className="page">
      <Link href="/academy" className="back-link">
        <Icon name="arrowLeft" size={12} /> Flight school
      </Link>

      <div className="lesson-layout">
        <article className="lesson-body">
          <header className="lesson-hero">
            <div className="lesson-kicker">
              {mod.title} · Lesson {String(lesson.number).padStart(2, '0')} · {lesson.minutes} min
            </div>
            <h1>{lesson.title}</h1>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              {completed ? <span className="badge mint">✓ logged</span> : current?.status === 'started' ? <span className="badge amber">in progress</span> : <span className="badge">not started</span>}
              {lesson.access === 'free' ? <span className="badge signal">free</span> : <span className="badge amber">pro</span>}
              <span className="badge">{lesson.kicker}</span>
            </div>
            <p className="lesson-obj">{lesson.objective}</p>
          </header>

          {locked ? (
            <>
              <div className="locked-banner">
                <span className="lock-pill">
                  <Icon name="lock" size={9} /> FLEET PRO
                </span>
                <h3 style={{ marginTop: 8 }}>This one is in the Pro flight plan.</h3>
                <p>
                  Context engineering, evals, incidents, orchestration and shipping are where agents stop being demos. The first three lessons are
                  free forever; the rest come with Pro.
                </p>
                <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" onClick={() => openPro('Unlock the full twelve-lesson flight plan.')}>
                    <Icon name="zap" size={13} /> Unlock Fleet Pro — $24/mo
                  </button>
                  <Link href="/academy" className="btn btn-ghost">
                    Back to free lessons
                  </Link>
                </div>
              </div>
              <div className="lock-blur" aria-hidden="true" style={{ marginTop: 22 }}>
                {lesson.sections[0] && (
                  <section>
                    <div className="prose">
                      <h2>{lesson.sections[0].heading}</h2>
                      {lesson.sections[0].body.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </>
          ) : (
            <>
              {lesson.sections.map((section, i) => (
                <section key={i}>
                  <div className="prose">
                    <h2>{section.heading}</h2>
                    {section.body.map((p, j) => (
                      <p key={j}>{p}</p>
                    ))}
                    {section.list && (
                      <ul>
                        {section.list.map((li, k) => (
                          <li key={k}>{li}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {section.code && (
                    <div className="code-block" style={{ margin: '14px 0 18px' }}>
                      <div className="cb-head">
                        <span>{section.code.lang || 'prompt'}</span>
                        <span>{section.code.content.split('\n').length} lines</span>
                      </div>
                      <pre>{section.code.content}</pre>
                    </div>
                  )}
                  {section.note && (
                    <div className="callout">
                      <div className="ct">{section.note.title}</div>
                      {section.note.body}
                    </div>
                  )}
                </section>
              ))}

              <div className="drill-card">
                <div className="dt">Drill · do it, don’t just read it</div>
                <h4>{lesson.drill.title}</h4>
                <p>{lesson.drill.body}</p>
                <Link href={lesson.drill.href} className="btn btn-sm">
                  {lesson.drill.cta || 'Open the drill'}
                  <Icon name="arrowUpRight" size={12} />
                </Link>
              </div>

              {lesson.checkpoint && lesson.checkpoint.length > 0 && (
                <div className="quiz">
                  <div className="row-between" style={{ marginBottom: 12 }}>
                    <span className="panel-title">Checkpoint</span>
                    <span className="footnote">
                      {Object.keys(answers).length}/{lesson.checkpoint.length} answered
                    </span>
                  </div>
                  {lesson.checkpoint.map((q, qi) => (
                    <div key={qi} style={{ marginBottom: qi === lesson.checkpoint.length - 1 ? 0 : 22 }}>
                      <div className="quiz-index">Question {qi + 1}</div>
                      <div className="quiz-q">{q.q}</div>
                      {q.options.map((opt, oi) => {
                        const picked = answers[qi] === oi;
                        const revealed = answers[qi] !== undefined;
                        const cls = revealed && oi === q.answer ? 'correct' : revealed && picked && oi !== q.answer ? 'wrong' : picked ? 'picked' : '';
                        return (
                          <button
                            key={oi}
                            className={'quiz-opt ' + cls}
                            onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                            disabled={completed && justLogged}
                          >
                            <span className="qk">{String.fromCharCode(65 + oi)}</span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                      {answers[qi] !== undefined && <div className="quiz-why">{q.why}</div>}
                    </div>
                  ))}
                  <div className="row-between" style={{ marginTop: 16, flexWrap: 'wrap', gap: 10 }}>
                    <span className="footnote">
                      {answeredAll ? `Score: ${score}% · ${score >= 100 ? 'clean sweep.' : score >= 50 ? 'passing, but read the why.' : 'worth another read.'}` : 'Answer both to log the lesson.'}
                    </span>
                    <button className="btn btn-primary btn-sm" onClick={logLesson} disabled={!answeredAll || submitting || (completed && !justLogged)}>
                      <Icon name="check" size={12} />
                      {completed || justLogged ? 'Lesson logged' : submitting ? 'Stamping…' : 'Log lesson + score'}
                    </button>
                  </div>
                </div>
              )}

              <div className="callout">
                <div className="ct">Five things to keep</div>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {lesson.takeaways.map((t) => (
                    <li key={t} style={{ marginBottom: 4 }}>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lesson-nav">
                {neighbors.prev ? (
                  <Link href={'/academy/' + neighbors.prev.slug} className="btn">
                    <Icon name="arrowLeft" size={13} /> {neighbors.prev.title}
                  </Link>
                ) : (
                  <span />
                )}
                {neighbors.next && (
                  <Link href={'/academy/' + neighbors.next.slug} className="btn btn-primary" style={{ justifyContent: 'space-between' }}>
                    Next: {neighbors.next.title}
                    <Icon name="arrowRight" size={13} />
                  </Link>
                )}
              </div>
            </>
          )}
        </article>

        <aside className="lesson-side">
          <div className="side-card">
            <div className="slabel">Lesson status</div>
            <div className="row" style={{ gap: 8 }}>
              <span className={'lesson-dot' + (completed ? ' done' : current?.status === 'started' ? ' started' : '')}>{completed ? '✓' : ''}</span>
              <span style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                {completed
                  ? 'Logged · ' + (Object.keys(answers).length ? score : current?.score || 0) + '% checkpoint'
                  : current?.status === 'started'
                    ? 'In progress'
                    : 'Not started'}
              </span>
            </div>
            <div className="footnote" style={{ marginTop: 8 }}>
              {lesson.minutes} min · {mod.title}
            </div>
          </div>

          <div className="side-card">
            <div className="slabel">You’ll leave knowing</div>
            <ul>
              {lesson.takeaways.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>

          <div className="side-card" style={{ borderColor: 'var(--signal-line)' }}>
            <div className="slabel" style={{ color: 'var(--signal)' }}>Field rule</div>
            <p>{lesson.promptTip}</p>
          </div>

          {!locked && (
            <div className="side-card">
              <div className="slabel">Take the drill</div>
              <p style={{ marginBottom: 9 }}>{lesson.drill.title}</p>
              <Link href={lesson.drill.href} className="btn btn-sm btn-block">
                {lesson.drill.cta || 'Open drill'}
              </Link>
            </div>
          )}

          {neighbors.next && (
            <div className="side-card">
              <div className="slabel">Next lesson</div>
              <p style={{ marginBottom: 6 }}>{neighbors.next.title}</p>
              <Link href={'/academy/' + neighbors.next.slug} className="link" style={{ fontSize: 11.5, fontWeight: 600 }}>
                Keep going →
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
