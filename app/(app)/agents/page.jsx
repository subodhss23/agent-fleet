'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Empty } from '@/components/ui/Primitives';
import { SearchInput, Segmented, Modal } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { money, timeAgo, compact } from '@/lib/format';
import { MODEL_BY_ID, SPECIALIST_BY_ID } from '@/lib/constants';

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function HangarPage() {
  const { agents: liveAgents, runs, pushToast, openRun, plan, openPro } = useFleet();
  const [full, setFull] = useState(null);
  const [q, setQ] = useState('');
  const [view, setView] = useState('active');
  const [project, setProject] = useState('all');
  const [sort, setSort] = useState('updated');
  const [confirmArchive, setConfirmArchive] = useState(null);
  const [busy, setBusy] = useState(false);

  const stats = useMemo(() => Object.fromEntries(liveAgents.map((a) => [a.id, a])), [liveAgents]);

  async function load() {
    try {
      const res = await fetch('/api/agents', { cache: 'no-store' });
      const data = await res.json();
      if (data.ok) setFull(data.agents);
    } catch (e) {
      /* keep snapshot list */
    }
  }
  useEffect(() => {
    load();
  }, []);

  const agents = useMemo(() => {
    const base = full || liveAgents.map((a) => ({ ...a, status: a.status || 'active' }));
    return base.map((a) => ({ ...a, ...(stats[a.id] || {}) }));
  }, [full, liveAgents, stats]);

  const projects = useMemo(() => Array.from(new Set(agents.map((a) => a.project))).sort(), [agents]);

  const filtered = useMemo(() => {
    let list = agents;
    if (view === 'active') list = list.filter((a) => a.status !== 'archived');
    if (view === 'archived') list = list.filter((a) => a.status === 'archived');
    if (project !== 'all') list = list.filter((a) => a.project === project);
    if (q.trim()) {
      const needle = q.toLowerCase();
      list = list.filter((a) =>
        [a.name, a.description, a.project, a.model, ...(a.tags || []), ...(a.skills || [])].join(' ').toLowerCase().includes(needle)
      );
    }
    const sorted = list.slice();
    if (sort === 'updated') sorted.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'cost') sorted.sort((a, b) => (b.cost || 0) - (a.cost || 0));
    if (sort === 'runs') sorted.sort((a, b) => (b.runs || 0) - (a.runs || 0));
    return sorted;
  }, [agents, view, project, q, sort]);

  const totalActive = agents.filter((a) => a.status !== 'archived').length;
  const totalRuns = agents.reduce((s, a) => s + (a.runs || 0), 0);
  const totalCost = agents.reduce((s, a) => s + (a.cost || 0), 0);
  const live = runs.filter((r) => r.status === 'running').length;

  async function patch(agent, body, message) {
    setBusy(true);
    try {
      const res = await fetch('/api/agents/' + agent.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!data.ok) {
        pushToast(data.message || 'Could not update the agent', 'err', data.error);
        return;
      }
      pushToast(message, 'ok');
      await load();
    } catch (e) {
      pushToast('Network hiccup', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(agent) {
    setBusy(true);
    try {
      const res = await fetch('/api/agents/' + agent.id + '/duplicate', { method: 'POST' });
      const data = await res.json();
      if (!data.ok) {
        pushToast(data.message || 'Clone failed', 'err');
        return;
      }
      pushToast(`${agent.name} cloned. Now make it yours.`, 'ok');
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHead
        eyebrow="Hangar · every agent on the board"
        title={<>The <em>hangar.</em></>}
        lede="Six seeded agents, one shared control surface. Edit the prompt, swap the model, tighten the guardrails — every save becomes a version you can diff."
        actions={
          <>
            <Link href="/library" className="btn btn-ghost">
              <Icon name="library" size={14} />
              Templates
            </Link>
            <Link href="/agents/new" className="btn btn-primary">
              <Icon name="plus" size={14} />
              New agent
            </Link>
          </>
        }
      />

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-body" style={{ display: 'flex', gap: 26, flexWrap: 'wrap', padding: '13px 18px' }}>
          <div className="inline-stat">
            <div className="l">Active agents</div>
            <div className="v">{totalActive}</div>
          </div>
          <div className="inline-stat">
            <div className="l">Flying now</div>
            <div className="v signal">{live}</div>
          </div>
          <div className="inline-stat">
            <div className="l">Recorded runs</div>
            <div className="v">{compact(totalRuns)}</div>
          </div>
          <div className="inline-stat">
            <div className="l">Spend in window</div>
            <div className="v">{money(totalCost, 2)}</div>
          </div>
          <div className="inline-stat" style={{ marginLeft: 'auto' }}>
            <div className="l">Plan</div>
            <div className="v" style={{ color: plan === 'pro' ? 'var(--signal)' : 'var(--ink-2)' }}>
              {plan === 'pro' ? 'FLEET PRO' : 'RECRUIT — 3 FREE LESSONS'}
            </div>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <SearchInput value={q} onChange={setQ} placeholder="Search agents, skills, projects…" />
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'archived', label: 'Archived' },
            { value: 'all', label: 'All' }
          ]}
        />
        <select className="select" style={{ width: 180 }} value={project} onChange={(e) => setProject(e.target.value)} aria-label="Filter by project">
          <option value="all">All projects</option>
          {projects.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select className="select" style={{ width: 170 }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort agents">
          <option value="updated">Recently updated</option>
          <option value="name">Name A–Z</option>
          <option value="runs">Most runs</option>
          <option value="cost">Highest spend</option>
        </select>
        <span className="footnote" style={{ marginLeft: 'auto' }}>
          {filtered.length} shown
        </span>
      </div>

      <div className="agent-grid">
        {agents.length === 0 && (
          <div className="panel" style={{ gridColumn: '1 / -1' }}>
            <Empty
              icon="agents"
              title="Empty hangar"
              body="No agents yet. Start from a template or write a mission from scratch — the compiler will do the assembly."
              action={
                <Link href="/agents/new" className="btn btn-primary" style={{ marginTop: 8 }}>
                  Build the first agent
                </Link>
              }
            />
          </div>
        )}
        {filtered.map((agent) => {
          const role = SPECIALIST_BY_ID[(agent.specialists || [])[0]];
          const model = MODEL_BY_ID[agent.model];
          const archived = agent.status === 'archived';
          return (
            <article className="agent-card" key={agent.id} style={{ '--accent-color': agent.color || 'var(--signal)' }}>
              <div className="agent-card-top">
                <span className="agent-avatar" style={{ background: agent.color || 'var(--signal)' }}>
                  {initials(agent.name)}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row-between">
                    <h3>
                      <Link href={'/agents/' + agent.id}>{agent.name}</Link>
                    </h3>
                    <span className="row" style={{ gap: 5 }}>
                      {archived ? <span className="badge">archived</span> : agent.activeRuns > 0 ? <span className="badge signal">{agent.activeRuns} live</span> : null}
                    </span>
                  </div>
                  <div className="footnote" style={{ marginTop: 2 }}>
                    v{agent.version} · {role ? role.name : 'generalist'} · {timeAgo(agent.updatedAt)} 
                  </div>
                </div>
              </div>
              <p className="agent-desc">{agent.description || 'No description yet. Give the next reader a clue.'}</p>
              <div className="agent-meta-row">
                {model && (
                  <span className="tag">
                    <i style={{ width: 5, height: 5, borderRadius: 2, background: model.color }} />
                    {model.name}
                  </span>
                )}
                <span className="tag">{agent.project}</span>
                {(agent.skills || []).slice(0, 2).map((s) => (
                  <span className="tag" key={s}>
                    {s}
                  </span>
                ))}
                {(agent.skills || []).length > 2 && <span className="tag">+{agent.skills.length - 2}</span>}
              </div>
              <div className="agent-stats">
                <div className="agent-stat">
                  <div className="l">Runs</div>
                  <div className="v">{agent.runs || 0}</div>
                </div>
                <div className="agent-stat">
                  <div className="l">Green</div>
                  <div className="v" style={{ color: (agent.successRate || 0) >= 80 ? 'var(--mint)' : 'var(--amber)' }}>
                    {Math.round(agent.successRate || 0)}%
                  </div>
                </div>
                <div className="agent-stat">
                  <div className="l">Spend</div>
                  <div className="v">{money(agent.cost || 0, 2)}</div>
                </div>
              </div>
              <div className="agent-card-foot">
                <button className="btn btn-sm" onClick={() => openRun(agent)} disabled={archived}>
                  <Icon name="play" size={12} />
                  Fly
                </button>
                <Link href={'/agents/' + agent.id} className="btn btn-sm">
                  <Icon name="edit" size={12} />
                  Studio
                </Link>
                <button className="icon-btn" title="Clone agent" onClick={() => duplicate(agent)} disabled={busy}>
                  <Icon name="copy" size={14} />
                </button>
                <button
                  className="icon-btn"
                  title={archived ? 'Restore agent' : 'Archive agent'}
                  onClick={() => (archived ? patch(agent, { status: 'active' }, `${agent.name} restored to the hangar.`) : setConfirmArchive(agent))}
                  disabled={busy}
                >
                  <Icon name={archived ? 'refresh' : 'archive'} size={14} />
                </button>
              </div>
            </article>
          );
        })}
        {!agents.length || (view !== 'archived' && (
          <Link href="/agents/new" className="agent-new-card">
            <span className="plus">+</span>
            <b>New agent</b>
            <span style={{ fontSize: 11.5, maxWidth: 190 }}>Mission, model, skills, tools, guardrails. Compiled prompt included.</span>
          </Link>
        ))}
      </div>

      {filtered.length === 0 && agents.length > 0 && (
        <div className="panel" style={{ marginTop: 14 }}>
          <Empty icon="search" title="No agents match" body="Loosen the filter or clear the search. The hangar is not hiding them." />
        </div>
      )}

      <Modal
        open={Boolean(confirmArchive)}
        onClose={() => setConfirmArchive(null)}
        title={'Archive ' + (confirmArchive?.name || 'agent') + '?'}
        sub="Archiving keeps every run, version and audit entry. It just stops the agent from being flown."
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirmArchive(null)}>
              Keep it
            </button>
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={async () => {
                const agent = confirmArchive;
                setConfirmArchive(null);
                await patch(agent, { status: 'archived' }, `${agent.name} archived. Runs and versions preserved.`);
              }}
            >
              <Icon name="archive" size={13} />
              Archive agent
            </button>
          </>
        }
      >
        <div className="notice">
          <b>{confirmArchive?.name}</b> has {confirmArchive?.runs || 0} recorded runs. Nothing is deleted — restore it any time from the Archived
          filter. Future schedules for this agent will be paused by the engine.
        </div>
      </Modal>
    </div>
  );
}
