'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel, Status, Health, Empty } from '@/components/ui/Primitives';
import { SearchInput, Segmented, Modal, Diff, CopyButton, RichText } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { money, compact, mmss, shortId } from '@/lib/format';
import { capture } from '@/lib/analytics';

const STATUS_RANK = { running: 0, paused: 1, queued: 2, pending_approval: 3, failed: 4, cancelled: 5, success: 6, killed: 7 };

function logTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function RunsInner() {
  const { runs: liveRuns, agents, pushToast, plan } = useFleet();
  const params = useSearchParams();
  const [fetched, setFetched] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(params.get('mode') === 'playground' ? 'playground' : 'all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [openId, setOpenId] = useState(params.get('run') || null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selected, setSelected] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareData, setCompareData] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/runs?limit=250', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setFetched(d.runs);
      })
      .catch(() => {});
  }, []);

  const runs = useMemo(() => {
    const map = new Map((fetched || []).map((r) => [r.id, r]));
    liveRuns.forEach((r) => {
      map.set(r.id, { ...(map.get(r.id) || {}), ...r });
    });
    return [...map.values()].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  }, [fetched, liveRuns]);

  const filtered = useMemo(() => {
    let list = runs;
    if (status === 'live') list = list.filter((r) => ['running', 'queued', 'paused', 'pending_approval'].includes(r.status));
    else if (status === 'success') list = list.filter((r) => r.status === 'success');
    else if (status === 'failed') list = list.filter((r) => ['failed', 'cancelled', 'killed'].includes(r.status));
    else if (status === 'playground') list = list.filter((r) => r.mode === 'playground');
    if (agentFilter !== 'all') list = list.filter((r) => r.agentId === agentFilter);
    if (q.trim()) {
      const needle = q.toLowerCase();
      list = list.filter((r) => [r.agentName, r.task, r.id, r.model, r.project, r.trigger].join(' ').toLowerCase().includes(needle));
    }
    return list;
  }, [runs, status, agentFilter, q]);

  const finished = runs.filter((r) => ['success', 'failed', 'killed', 'cancelled'].includes(r.status));
  const successCount = runs.filter((r) => r.status === 'success').length;
  const totalCost = runs.reduce((s, r) => s + Number(r.cost || 0), 0);
  const tokens = runs.reduce((s, r) => s + Number(r.tokensIn || 0) + Number(r.tokensOut || 0), 0);

  async function loadDetail(id, track) {
    setDetailLoading(true);
    try {
      const res = await fetch('/api/runs/' + id, { cache: 'no-store' });
      const data = await res.json();
      if (data.ok) {
        setDetail(data);
        if (track) capture('run_viewed', { run_id: id, mode: data.run.mode, status: data.run.status });
      }
      else {
        pushToast(data.message || 'Could not load that run', 'err');
        setOpenId(null);
      }
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    if (!openId) {
      setDetail(null);
      return;
    }
    loadDetail(openId, true);
    const interval = setInterval(() => loadDetail(openId, false), 6000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  useEffect(() => {
    if (!openId) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openId]);

  async function control(kind) {
    if (!detail?.run) return;
    setBusy(true);
    try {
      const res = await fetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, id: detail.run.id })
      });
      const data = await res.json();
      if (!data.ok) pushToast(data.message || 'Action failed', 'err', data.error);
      else {
        pushToast(kind === 'kill' ? 'Run killed. Spend stopped, log kept.' : kind === 'rerun' ? 'Rerun queued.' : `Run ${kind}d.`, kind === 'kill' ? 'warn' : 'ok');
        if (kind === 'kill') setOpenId(null);
        else loadDetail(detail.run.id);
      }
    } finally {
      setBusy(false);
    }
  }

  function toggleSelect(id) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 2 ? s : [...s, id]));
  }

  async function openCompare() {
    if (selected.length !== 2) return;
    setCompareOpen(true);
    setCompareData(null);
    try {
      const [a, b] = await Promise.all(
        selected.map((id) => fetch('/api/runs/' + id, { cache: 'no-store' }).then((r) => r.json()))
      );
      if (a.ok && b.ok) setCompareData([a, b]);
    } catch (e) {
      pushToast('Could not load the comparison', 'err');
    }
  }

  function exportCsv() {
    const head = 'id,agent,mode,status,model,trigger,started_at,duration_s,cost_usd,tokens_in,tokens_out,health,errors';
    const lines = filtered.map((r) =>
      [
        r.id,
        '"' + (r.agentName || '').replace(/"/g, '""') + '"',
        r.mode,
        r.status,
        r.model,
        r.trigger,
        r.startedAt,
        Math.round(r.elapsed),
        Number(r.cost || 0).toFixed(5),
        Math.round(r.tokensIn),
        Math.round(r.tokensOut),
        Math.round(r.health),
        Object.values(r.toolErrors || {}).reduce((s, n) => s + Number(n || 0), 0)
      ].join(',')
    );
    const blob = new Blob([head + '\n' + lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agent-fleet_runs.csv';
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${filtered.length} runs. Take it to the retro.`, 'ok');
  }

  return (
    <div className="page">
      <PageHead
        eyebrow="Black box · every run, every tool call"
        title={
          <>
            The <em>flight recorder.</em>
          </>
        }
        lede="Not a log viewer — a black box. Click any run to replay the prompt, the tool calls, the tokens, the failures and the deliverable. Kill from here too."
        actions={
          <>
            <button className="btn btn-ghost" onClick={exportCsv}>
              <Icon name="download" size={14} /> Export CSV
            </button>
            <Link href="/agents" className="btn btn-primary">
              <Icon name="play" size={13} /> Fly an agent
            </Link>
          </>
        }
      />

      <div className="panel" style={{ marginBottom: 14 }}>
        <div className="panel-body" style={{ display: 'flex', gap: 26, flexWrap: 'wrap', padding: '13px 18px' }}>
          <div className="inline-stat">
            <div className="l">In window</div>
            <div className="v">{runs.length}</div>
          </div>
          <div className="inline-stat">
            <div className="l">Finished</div>
            <div className="v">{finished.length}</div>
          </div>
          <div className="inline-stat">
            <div className="l">Green</div>
            <div className="v" style={{ color: 'var(--mint)' }}>
              {finished.length ? Math.round((successCount / finished.length) * 100) : 0}%
            </div>
          </div>
          <div className="inline-stat">
            <div className="l">Spend</div>
            <div className="v">{money(totalCost, 2)}</div>
          </div>
          <div className="inline-stat">
            <div className="l">Tokens</div>
            <div className="v">{compact(tokens)}</div>
          </div>
          <div className="inline-stat" style={{ marginLeft: 'auto' }}>
            <div className="l">Mode</div>
            <div className="v">{plan === 'pro' ? 'FULL RETENTION' : '7-DAY DEMO'}</div>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <SearchInput value={q} onChange={setQ} placeholder="Search agent, task, run id…" />
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All' },
            { value: 'live', label: 'Live' },
            { value: 'success', label: 'Green' },
            { value: 'failed', label: 'Red' },
            { value: 'playground', label: 'Wind tunnel' }
          ]}
        />
        <select className="select" style={{ width: 190 }} value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)} aria-label="Filter by agent">
          <option value="all">All agents</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        {selected.length > 0 && (
          <button className="btn btn-sm" onClick={selected.length === 2 ? openCompare : undefined} disabled={selected.length !== 2}>
            <Icon name="analytics" size={12} />
            Compare {selected.length}/2
          </button>
        )}
        <span className="footnote" style={{ marginLeft: 'auto' }}>
          {filtered.length} shown
        </span>
      </div>

      <Panel flush>
        {filtered.length === 0 ? (
          <Empty icon="runs" title="No runs match" body="Clear the filters or send an agent up. The recorder only knows what actually happened." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 34 }} />
                  <th>Agent / task</th>
                  <th>Status</th>
                  <th>Model</th>
                  <th>Duration</th>
                  <th>Tokens</th>
                  <th>Cost</th>
                  <th>Health</th>
                  <th>Trigger</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((run) => (
                  <tr key={run.id} className="clickable" onClick={() => setOpenId(run.id)}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <span
                        className={'runsel'}
                        role="checkbox"
                        aria-checked={selected.includes(run.id)}
                        tabIndex={0}
                        onClick={() => toggleSelect(run.id)}
                        onKeyDown={(e) => e.key === 'Enter' && toggleSelect(run.id)}
                        style={{
                          display: 'inline-grid',
                          placeItems: 'center',
                          width: 16,
                          height: 16,
                          borderRadius: 4,
                          border: '1px solid ' + (selected.includes(run.id) ? 'var(--signal)' : 'var(--line-2)'),
                          background: selected.includes(run.id) ? 'var(--signal)' : 'transparent',
                          color: 'var(--signal-ink)',
                          fontSize: 10,
                          cursor: 'pointer'
                        }}
                      >
                        {selected.includes(run.id) ? '✓' : ''}
                      </span>
                    </td>
                    <td>
                      <div className="agent-cell">
                        <span
                          className="avatar-dot"
                          style={{ background: (agents.find((a) => a.id === run.agentId)?.color) || 'var(--panel-3)', color: 'var(--ink)' }}
                        >
                          {String(run.agentName || '?').slice(0, 2).toUpperCase()}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div className="nm">
                            {run.agentName} {run.mode === 'playground' && <span className="tag blue">wind tunnel</span>}
                          </div>
                          <div className="sub run-row-task">{run.task}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Status status={run.status} />
                    </td>
                    <td>
                      <span className="row-model mono" style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>
                        {run.model}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <span className="num">{mmss(run.elapsed)}</span>
                        {['running', 'queued', 'paused', 'pending_approval'].includes(run.status) && (
                          <div className="bar" style={{ width: 60 }}>
                            <i style={{ width: Math.max(3, run.progress || 0) + '%' }} />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="num nowrap">
                      {compact(run.tokensIn)} <span style={{ color: 'var(--ink-4)' }}>→</span> {compact(run.tokensOut)}
                    </td>
                    <td className="num">{money(run.cost, 3)}</td>
                    <td>
                      <Health value={run.health} />
                    </td>
                    <td>
                      <span className="tag">{run.trigger}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pagination-note">
              Showing {filtered.length} of {runs.length} runs · click a row to open its black box · live values stream in
            </div>
          </div>
        )}
      </Panel>

      {openId && (
        <>
          <div className="drawer-scrim" onClick={() => setOpenId(null)} />
          <aside className="drawer" role="dialog" aria-label="Run detail">
            {detailLoading && !detail && (
              <div className="drawer-body">
                <div className="chart-empty">Pulling the flight recorder…</div>
              </div>
            )}
            {detail && detail.run && (
              <>
                <div className="drawer-head">
                  <div className="row-between">
                    <div>
                      <div className="eyebrow" style={{ marginBottom: 4 }}>
                        {shortId(detail.run.id)} · {detail.run.mode === 'playground' ? 'wind tunnel' : 'live run'} · v{detail.run.version}
                      </div>
                      <h3 style={{ fontSize: 20, letterSpacing: '-0.02em' }}>
                        {detail.run.agentName}{' '}
                        {detail.agent && (
                          <Link href={'/agents/' + detail.agent.id} className="link" style={{ fontSize: 12, fontWeight: 500 }}>
                            open agent
                          </Link>
                        )}
                      </h3>
                      <div className="row" style={{ gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                        <Status status={detail.run.status} />
                        <span className="tag">{detail.run.model}</span>
                        <span className="tag">{detail.run.project}</span>
                        <span className="tag">{detail.run.trigger}</span>
                      </div>
                    </div>
                    <button className="icon-btn" onClick={() => setOpenId(null)} aria-label="Close">
                      <Icon name="x" />
                    </button>
                  </div>
                  <div className="rtask" style={{ marginTop: 10, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
                    {detail.run.task}
                  </div>
                </div>
                <div className="drawer-body">
                  <div className="stat-grid">
                    <div>
                      <div className="l">Elapsed</div>
                      <div className="v">{mmss(detail.run.elapsed)}</div>
                    </div>
                    <div>
                      <div className="l">Health</div>
                      <div className="v" style={{ color: detail.run.health >= 90 ? 'var(--mint)' : detail.run.health >= 70 ? 'var(--amber)' : 'var(--rose)' }}>
                        {detail.run.health}%
                      </div>
                    </div>
                    <div>
                      <div className="l">Cost</div>
                      <div className="v">{money(detail.run.cost, 4)}</div>
                    </div>
                    <div>
                      <div className="l">Tokens in</div>
                      <div className="v">{compact(detail.run.tokensIn)}</div>
                    </div>
                    <div>
                      <div className="l">Tokens out</div>
                      <div className="v">{compact(detail.run.tokensOut)}</div>
                    </div>
                    <div>
                      <div className="l">Context</div>
                      <div className="v">{Math.round(detail.run.ctxPct || 0)}%</div>
                    </div>
                  </div>

                  {detail.run.lastError && (
                    <div className="notice rose" style={{ borderColor: 'rgba(255,133,128,.3)', color: 'var(--rose)', marginBottom: 14 }}>
                      <b>Last tool failure:</b> {detail.run.lastError}
                    </div>
                  )}

                  <div className="row-between" style={{ marginBottom: 8 }}>
                    <span className="panel-title">Flight recorder</span>
                    <span className="footnote">{detail.events.length} events</span>
                  </div>
                  <div className="timeline">
                    {detail.events.map((e) => (
                      <div className={'tl-item ' + (e.severity === 'error' ? 'error' : e.type === 'finish' ? 'finish' : e.type === 'guard' ? 'guard' : '')} key={e.id}>
                        <div className="tl-head">
                          <span className="tl-label">{e.label}</span>
                          {e.durationMs != null && <span className="footnote">{e.durationMs}ms</span>}
                          <span className="tl-time">{logTime(e.ts)}</span>
                        </div>
                        {e.detail && <div className={'tl-detail' + (e.severity === 'error' ? ' error' : '')}>{e.detail}</div>}
                      </div>
                    ))}
                  </div>

                  {detail.run.result && (
                    <>
                      <div className="row-between" style={{ margin: '18px 0 8px' }}>
                        <span className="panel-title">Deliverable</span>
                        <CopyButton text={detail.run.result} label="Copy" className="btn btn-xs btn-ghost" />
                      </div>
                      <RichText text={detail.run.result} />
                    </>
                  )}

                  {detail.run.promptSnapshot && (
                    <details style={{ marginTop: 16 }}>
                      <summary style={{ cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 9.5, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
                        Prompt this run actually received ({compact(Math.ceil((detail.run.promptSnapshot || '').length / 4))} tok)
                      </summary>
                      <div className="code-block" style={{ marginTop: 8 }}>
                        <div className="cb-head">
                          <span>prompt snapshot · v{detail.run.version}</span>
                          <CopyButton text={detail.run.promptSnapshot} label="Copy" className="btn btn-xs btn-ghost" />
                        </div>
                        <pre style={{ maxHeight: 260, overflow: 'auto' }}>{detail.run.promptSnapshot}</pre>
                      </div>
                    </details>
                  )}
                </div>
                <div className="drawer-foot">
                  {['running', 'queued', 'paused'].includes(detail.run.status) && (
                    <button className="btn btn-danger" onClick={() => control('kill')} disabled={busy}>
                      <Icon name="x" size={13} /> Kill
                    </button>
                  )}
                  {detail.run.status === 'running' && (
                    <button className="btn" onClick={() => control('pause')} disabled={busy}>
                      <Icon name="pause" size={13} /> Pause
                    </button>
                  )}
                  {detail.run.status === 'paused' && (
                    <button className="btn" onClick={() => control('resume')} disabled={busy}>
                      <Icon name="play" size={13} /> Resume
                    </button>
                  )}
                  {['success', 'failed', 'killed', 'cancelled'].includes(detail.run.status) && (
                    <button className="btn btn-primary" onClick={() => control('rerun')} disabled={busy}>
                      <Icon name="refresh" size={13} /> Rerun
                    </button>
                  )}
                  {detail.agent && (
                    <Link href={'/agents/' + detail.agent.id} className="btn btn-ghost">
                      <Icon name="edit" size={13} /> Open studio
                    </Link>
                  )}
                  <span style={{ marginLeft: 'auto' }} />
                  <CopyButton text={detail.run.id} label="Copy id" className="btn btn-ghost" />
                </div>
              </>
            )}
          </aside>
        </>
      )}

      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare two runs"
        sub="Same metrics, side by side. The prompt diff at the bottom is where the answer usually lives."
        wide
      >
        {!compareData && <div className="chart-empty">Loading both flight recorders…</div>}
        {compareData && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {compareData.map((d) => (
                <div className="panel" key={d.run.id} style={{ background: 'var(--bg-2)' }}>
                  <div className="panel-body" style={{ padding: 13 }}>
                    <div className="row-between">
                      <b style={{ fontSize: 13 }}>{d.run.agentName}</b>
                      <Status status={d.run.status} />
                    </div>
                    <div className="rtask" style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4, minHeight: 32 }}>
                      {d.run.task}
                    </div>
                    <div className="est-row">
                      <span className="k">Model</span>
                      <span className="v">{d.run.model}</span>
                    </div>
                    <div className="est-row">
                      <span className="k">Duration</span>
                      <span className="v">{mmss(d.run.elapsed)}</span>
                    </div>
                    <div className="est-row">
                      <span className="k">Cost</span>
                      <span className="v">{money(d.run.cost, 4)}</span>
                    </div>
                    <div className="est-row">
                      <span className="k">Tokens</span>
                      <span className="v">
                        {compact(d.run.tokensIn)} → {compact(d.run.tokensOut)}
                      </span>
                    </div>
                    <div className="est-row">
                      <span className="k">Health</span>
                      <span className="v">{d.run.health}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="label" style={{ margin: '16px 0 6px' }}>
              Prompt diff — left → right
            </div>
            <Diff before={compareData[0].run.promptSnapshot || ''} after={compareData[1].run.promptSnapshot || ''} />
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function RunsPage() {
  return (
    <Suspense fallback={<div className="page"><div className="chart-empty">Opening the black box…</div></div>}>
      <RunsInner />
    </Suspense>
  );
}
