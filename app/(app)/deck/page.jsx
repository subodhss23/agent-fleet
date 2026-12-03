'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel, Kpi, Status, Health, Empty, SectionHead, Meter } from '@/components/ui/Primitives';
import { RadarScope, AreaChart } from '@/components/ui/charts';
import { Modal } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { money, compact, mmss, clockLabel } from '@/lib/format';
import { LESSONS, isLessonLocked } from '@/lib/curriculum';

export default function DeckPage() {
  const {
    agents,
    runs,
    kpis,
    series,
    activity,
    findings,
    settings,
    connected,
    progress,
    plan,
    openRun,
    pushToast,
    refresh,
    openPro
  } = useFleet();
  const router = useRouter();
  const [killOpen, setKillOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const live = runs.filter((r) => ['running', 'queued', 'paused', 'pending_approval'].includes(r.status));
  const flying = live.filter((r) => r.status === 'running');
  const idleAgents = agents.filter((a) => !live.some((r) => r.agentId === a.id)).length;
  const liveToolErrors = live.reduce((sum, r) => sum + Object.values(r.toolErrors || {}).reduce((x, n) => x + Number(n || 0), 0), 0);
  const cap = Number(settings.spendCap || kpis.cap || 25);
  const spend = Number(kpis.spendToday || 0);

  const nextLesson = useMemo(() => {
    const done = (slug) => progress?.[slug]?.status === 'complete';
    return LESSONS.find((l) => !done(l.slug)) || LESSONS[0];
  }, [progress]);
  const nextLocked = isLessonLocked(nextLesson, plan);
  const lessonsDone = LESSONS.filter((l) => progress?.[l.slug]?.status === 'complete').length;

  const spendProjection = useMemo(() => {
    const values = series.spend || [];
    if (values.length < 3) return null;
    const first = values[0];
    const last = values[values.length - 1];
    const slope = (last - first) / Math.max(1, values.length - 1);
    return { value: Math.max(last, last + slope * 18) };
  }, [series.spend]);

  async function action(kind, payload) {
    setBusy(true);
    try {
      const res = await fetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, ...(payload || {}) })
      });
      const data = await res.json();
      if (!data.ok) pushToast(data.message || 'That action did not stick', 'err', data.error);
      return data;
    } catch (e) {
      pushToast('Network hiccup', 'err');
      return { ok: false };
    } finally {
      setBusy(false);
    }
  }

  async function killAll() {
    const data = await action('killall');
    if (data.ok) pushToast(`Killed ${data.count} run${data.count === 1 ? '' : 's'}. Spend stopped. Logs kept.`, 'warn');
    setKillOpen(false);
  }

  async function inject() {
    const data = await action('inject');
    if (data.ok) pushToast(`Injected ${data.tool} failure on ${data.agent}. Watch the detectors.`, 'warn');
    else pushToast(data.message || 'No live run to poke', 'warn');
  }

  const greetingTitle = flying.length ? (
    <>
      {flying.length} <em>on the wing.</em>
    </>
  ) : (
    <>
      Quiet <em>scope.</em>
    </>
  );

  return (
    <div className="page">
      <PageHead
        eyebrow="Live operations · SSE every 2s"
        title={greetingTitle}
        lede={
          flying.length
            ? `${agents.length} agents in the hangar, ${live.length} in flight or waiting. Radar, burn and every tool call are below — no refresh button required.`
            : 'Nothing is flying. That is either peace or a problem — the detectors will tell you which.'
        }
        actions={
          <>
            <button className="btn btn-ghost btn-sm" onClick={inject} disabled={busy} title="Inject a synthetic tool failure (demo)">
              <Icon name="zap" size={13} />
              Inject fault
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setKillOpen(true)} disabled={!flying.length}>
              <Icon name="x" size={13} />
              Kill all
            </button>
            <Link href="/agents/new" className="btn btn-primary" data-tour="new-agent">
              <Icon name="plus" size={14} />
              New agent
            </Link>
          </>
        }
      />

      <div className="kpi-grid" data-tour="kpis">
        <Kpi
          label="Running"
          icon="play"
          value={kpis.running || 0}
          sub={`/ ${settings.concurrency || 4} slots`}
          delta={`${live.length} in flight or waiting`}
          spark={(series.throughput || []).slice(-18)}
          bar={Math.min(100, ((kpis.running || 0) / Math.max(1, settings.concurrency || 4)) * 100)}
        />
        <Kpi
          label="Fleet health"
          icon="activity"
          value={(kpis.health || 0) + '%'}
          delta={(kpis.health || 0) >= 90 ? 'nominal' : 'degraded — check findings'}
          tone={(kpis.health || 0) >= 90 ? 'up' : 'down'}
          bar={kpis.health || 0}
        />
        <Kpi
          label="Burn today"
          icon="dollar"
          value={money(spend, 2)}
          sub={`of ${money(cap, 2)}`}
          delta={`${Math.round((spend / Math.max(0.01, cap)) * 100)}% of the daily cap`}
          bar={(spend / Math.max(0.01, cap)) * 100}
        />
        <Kpi
          label="Success rate"
          icon="check"
          value={(kpis.successRate || 0).toFixed(1) + '%'}
          delta={`last ${Math.min(50, (series.durations || []).length)} finished runs`}
          tone={(kpis.successRate || 0) >= 90 ? 'up' : 'down'}
        />
        <Kpi
          label="On the gate"
          icon="approvals"
          value={kpis.pending || 0}
          sub={`+${kpis.queued || 0} queued`}
          delta={kpis.pending ? 'waiting on an admin' : 'no approvals pending'}
          bar={(kpis.pending || 0) > 0 ? 100 : 0}
        />
      </div>

      <div className="deck-split">
        <Panel title="Fleet radar" icon="deck" meta={`${agents.filter((a) => a.activeRuns > 0).length} contacts`}>
          <div className="radar-wrap" data-tour="radar">
            <RadarScope agents={agents} runs={live} onSelect={(agent) => router.push('/agents/' + agent.id)} />
            <div className="radar-legend">
              <div className="radar-legend-head">
                <span>Contact</span>
                <span>State</span>
              </div>
              {agents.length === 0 && <p className="dim" style={{ fontSize: 12, padding: 9 }}>No agents yet. The scope is honest about that.</p>}
              {agents.map((agent) => {
                const active = live.filter((r) => r.agentId === agent.id && r.status === 'running').length;
                return (
                  <button
                    key={agent.id}
                    className="radar-legend-item"
                    style={{ background: 'none', border: '1px solid transparent', textAlign: 'left', width: '100%' }}
                    onClick={() => router.push('/agents/' + agent.id)}
                  >
                    <span className="dot" style={{ background: agent.color || 'var(--signal)', boxShadow: active ? `0 0 8px ${agent.color}` : 'none' }} />
                    <span className="nm">{agent.name}</span>
                    <span className="meta">{active ? active + ' live' : agent.model}</span>
                  </button>
                );
              })}
              <div className="footnote" style={{ padding: '10px 9px 0', display: 'flex', justifyContent: 'space-between' }}>
                <span>{connected ? 'STREAM OK' : 'RECONNECTING'}</span>
                <span>SWEEP 7S</span>
              </div>
            </div>
          </div>
          <div className="radar-readout">
            <div>
              <div className="l">Contacts live</div>
              <div className="v">
                {flying.length} <small>/ {agents.length}</small>
              </div>
            </div>
            <div>
              <div className="l">Idle</div>
              <div className="v">{idleAgents}</div>
            </div>
            <div>
              <div className="l">Tool failures</div>
              <div className="v" style={{ color: liveToolErrors ? 'var(--rose)' : 'var(--mint)' }}>
                {liveToolErrors}
              </div>
            </div>
            <div>
              <div className="l">On the gate</div>
              <div className="v" style={{ color: kpis.pending ? 'var(--amber)' : 'var(--ink)' }}>
                {kpis.pending || 0}
              </div>
            </div>
          </div>
        </Panel>

        <Panel
          title="Now flying"
          icon="runs"
          meta={`${flying.length} live · ${live.length - flying.length} waiting`}
          flush
          action={
            <Link href="/runs" className="btn btn-xs btn-ghost">
              All runs →
            </Link>
          }
        >
          <div className="run-list">
            {live.length === 0 && (
              <Empty
                icon="play"
                title="Nothing on the scope"
                body="Spin up an agent or take a lesson — the radar needs something to chew on."
                action={
                  <Link href="/agents/new" className="btn btn-sm btn-primary" style={{ marginTop: 6 }}>
                    Build an agent
                  </Link>
                }
              />
            )}
            {live
              .slice()
              .sort((a, b) => {
                const rank = { running: 0, paused: 1, queued: 2, pending_approval: 3 };
                return (rank[a.status] || 0) - (rank[b.status] || 0);
              })
              .map((run) => (
                <Link className="run-item" href={'/runs?run=' + run.id} key={run.id}>
                  <div className="rmain">
                    <div className="rtop">
                      <span className="rname">{run.agentName}</span>
                      <Status status={run.status} />
                      <span className="tag">{run.model}</span>
                    </div>
                    <div className="rtask" title={run.task}>
                      {run.task}
                    </div>
                    <div className="cell-progress" style={{ marginTop: 7 }}>
                      <div className="bar" style={{ width: '100%' }}>
                        <i
                          style={{
                            width: Math.max(3, run.status === 'running' ? run.progress : run.status === 'queued' ? 2 : 100) + '%',
                            background: run.status === 'failed' ? 'var(--rose)' : run.status === 'pending_approval' ? 'var(--amber)' : 'var(--signal)'
                          }}
                        />
                      </div>
                      <div className="footnote" style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>
                          {run.status === 'running' ? `${mmss(run.elapsed)} / ${mmss(run.est)}` : run.status === 'queued' ? 'waiting for a slot' : run.status === 'pending_approval' ? 'needs sign-off' : 'paused'}
                        </span>
                        <span>{run.status === 'running' ? Math.round(run.speed || 0) + ' tok/s · ' + money(run.cost) : money(run.cost)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="rright">
                    <Health value={run.health} showTrack={false} />
                    <div className="rtime">{run.status === 'running' ? 'live' : clockLabel(run.startedAt)}</div>
                  </div>
                </Link>
              ))}
          </div>
        </Panel>
      </div>

      <div className="deck-charts">
        <Panel
          title="Burn today"
          icon="dollar"
          meta={`${money(spend, 2)} of ${money(cap, 2)} · ${Math.round((spend / Math.max(0.01, cap)) * 100)}%`}
          action={
            <Link href="/budgets" className="btn btn-xs btn-ghost">
              Chargeback →
            </Link>
          }
        >
          <AreaChart data={series.spend} color="signal" height={148} projection={spendProjection} label="Cumulative spend today" />
          <div className="row-between" style={{ marginTop: 8 }}>
            <div className="chart-legend">
              <span>
                <i style={{ background: 'var(--signal)' }} /> cumulative spend
              </span>
              <span>
                <i style={{ background: 'var(--amber)' }} /> projection
              </span>
            </div>
            <span className="footnote">{spend > cap ? 'CAP EXCEEDED' : 'HEADROOM ' + money(cap - spend, 2)}</span>
          </div>
          <div className="panel" style={{ marginTop: 12, background: 'var(--bg-2)', border: '1px solid var(--line)' }}>
            <div className="panel-body" style={{ padding: '10px 12px', display: 'flex', gap: 22, flexWrap: 'wrap' }}>
              <div className="inline-stat">
                <div className="l">Tokens in</div>
                <div className="v">{compact(kpis.tokensIn)}</div>
              </div>
              <div className="inline-stat">
                <div className="l">Tokens out</div>
                <div className="v">{compact(kpis.tokensOut)}</div>
              </div>
              <div className="inline-stat">
                <div className="l">Error rate</div>
                <div className="v" style={{ color: (kpis.errorRate || 0) > 8 ? 'var(--rose)' : 'var(--ink)' }}>
                  {(kpis.errorRate || 0).toFixed(1)}%
                </div>
              </div>
              <div className="inline-stat">
                <div className="l">Avg run</div>
                <div className="v">{mmss(kpis.avgDuration)}</div>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Throughput" icon="analytics" meta={`${Math.round((series.throughput || []).slice(-1)[0] || 0)} tok/s fleet avg`}>
          <AreaChart data={series.throughput} color="mint" height={148} label="Fleet average throughput" />
          <div className="chart-legend" style={{ marginTop: 8 }}>
            <span>
              <i style={{ background: 'var(--mint)' }} /> tokens / second, live average
            </span>
          </div>
          <div className="divider" style={{ margin: '12px 0' }} />
          <div className="row-between">
            <span className="footnote">CONTEXT PRESSURE · LIVE RUNS</span>
            <Link href="/analytics" className="footnote link">
              TELEMETRY →
            </Link>
          </div>
          <div style={{ marginTop: 6 }}>
            {flying.length === 0 && <p className="dim" style={{ fontSize: 11.5, padding: '6px 0' }}>No live context to measure.</p>}
            {flying.slice(0, 3).map((run) => (
              <Meter
                key={run.id}
                label={run.agentName}
                value={run.ctxPct || 0}
                max={100}
                color={(run.ctxPct || 0) > 80 ? 'rose' : (run.ctxPct || 0) > 50 ? 'amber' : 'blue'}
                display={Math.round(run.ctxPct || 0) + '%'}
                title={`${run.agentName} context pressure`}
              />
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <Panel
          title="Copilot findings"
          icon="sparkles"
          meta={findings.length ? `${findings.length} open` : 'scanning every 8s'}
          flush
          action={
            <Link href="/analytics" className="btn btn-xs btn-ghost">
              Telemetry →
            </Link>
          }
        >
          <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {findings.length === 0 && (
              <Empty icon="shield" title="No findings" body="Detectors are watching for budget breaches, tool-error clusters and context cliffs. Nothing to fix right now." />
            )}
            {findings.slice(0, 3).map((f) => (
              <div className={'finding ' + (f.severity === 'critical' ? 'critical' : '')} key={f.id}>
                <div className="ftop">
                  <span className={'badge ' + (f.severity === 'critical' ? 'rose' : 'amber')}>{f.severity}</span>
                  <span className="footnote">{clockLabel(f.ts)}</span>
                </div>
                <div className="ftitle">{f.title}</div>
                <div className="fbody">{f.body}</div>
                <div className="fact">
                  <Link href={'/runs?run=' + f.runId} className="btn btn-xs">
                    Inspect
                  </Link>
                  <button className="btn btn-xs btn-ghost" onClick={() => action('finding-fix', { id: f.id })} disabled={busy}>
                    {f.fix?.label || 'Fix'}
                  </button>
                  <button className="btn btn-xs btn-ghost" onClick={() => action('finding-dismiss', { id: f.id })} disabled={busy}>
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Mission feed" icon="activity" meta="live" flush>
          <div className="feed" style={{ maxHeight: 340, overflowY: 'auto' }}>
            {activity.length === 0 && <Empty icon="activity" title="Quiet log" body="Runs, kills, approvals and prompt versions land here." />}
            {activity.slice(0, 9).map((item, i) => (
              <div className="feed-item" key={i}>
                <div className="feed-time">{clockLabel(item.ts)}</div>
                <div className="feed-body">
                  <span className="feed-actor">{item.actor}</span>
                  <span>{item.text}</span>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <div className="panel-body" style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="row" style={{ gap: 12, minWidth: 240, flex: '1 1 300px' }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, border: '1px solid var(--signal-line)', background: 'var(--signal-soft)', display: 'grid', placeItems: 'center', color: 'var(--signal)' }}>
              <Icon name="academy" size={19} />
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: 3 }}>
                Flight school · {lessonsDone}/{LESSONS.length} logged
              </div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                Next up: {nextLesson.title} {nextLocked && <span className="lock-pill">PRO</span>}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 2 }}>
                {nextLesson.minutes} min · {nextLesson.kicker}
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: 8, marginLeft: 'auto' }}>
            <Link href={'/academy/' + nextLesson.slug} className="btn btn-sm" onClick={(e) => { if (nextLocked) { e.preventDefault(); openPro('That lesson is in the Pro flight plan.'); } }}>
              {nextLocked ? 'Unlock lesson' : 'Continue lesson'}
              <Icon name="arrowRight" size={13} />
            </Link>
            <Link href="/academy" className="btn btn-sm btn-ghost">
              All lessons
            </Link>
          </div>
        </div>
      </div>

      <Modal
        open={killOpen}
        onClose={() => setKillOpen(false)}
        title="Kill every live run?"
        sub={`${flying.length} run${flying.length === 1 ? '' : 's'} will stop immediately. Spend stops, flight recorders stay.`}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setKillOpen(false)}>
              Keep flying
            </button>
            <button className="btn btn-danger" onClick={killAll} disabled={busy}>
              <Icon name="x" size={13} />
              Kill {flying.length} run{flying.length === 1 ? '' : 's'}
            </button>
          </>
        }
      >
        <div className="notice">
          <b>This is the seatbelt, not the ejector seat.</b> Killing a run is logged in the audit trail, the operator is recorded, and every
          event stays available in the black box. You can rerun it once you know what went wrong.
        </div>
      </Modal>
    </div>
  );
}
