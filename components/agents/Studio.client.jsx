'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead } from '@/components/ui/Primitives';
import { Modal, Diff, CopyButton } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import {
  MODELS,
  MODEL_BY_ID,
  SPECIALISTS,
  SKILLS,
  SKILL_BY_ID,
  SKILL_CATEGORIES,
  SPECIALIST_BY_ID,
  TOOLS,
  PROJECT_NAMES,
  TEMPLATES,
  OUTPUT_FORMATS,
  RISK_LABEL
} from '@/lib/constants';
import { composeAgent, estimateRun, detectIssues, normalizeAgent, slugify } from '@/lib/prompts';
import { money, compact, timeAgo } from '@/lib/format';
import { capture } from '@/lib/analytics';

const TONE_COLOR = {
  accent: 'var(--signal)',
  ink: 'var(--ink-2)',
  mint: 'var(--mint)',
  violet: 'var(--violet)',
  blue: 'var(--blue)',
  amber: 'var(--amber)',
  danger: 'var(--rose)'
};

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function Studio({ agent: serverAgent, versions: serverVersions, isNew }) {
  const router = useRouter();
  const { openRun, pushToast, plan, openPro } = useFleet();
  const initialAgent = useMemo(
    () =>
      normalizeAgent(
        serverAgent || {
          name: 'Untitled agent',
          description: '',
          model: 'gpt-4o',
          corePrompt: '',
          specialists: [],
          skills: [],
          tools: [],
          project: 'Internal R&D',
          tags: [],
          guardrails: {}
        }
      ),
    [serverAgent]
  );
  const [draft, setDraft] = useState(initialAgent);
  const [initial, setInitial] = useState(initialAgent);
  const [versions, setVersions] = useState(serverVersions || []);
  const [tab, setTab] = useState('blueprint');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [skillQ, setSkillQ] = useState('');
  const [category, setCategory] = useState('All');
  const [diffVersion, setDiffVersion] = useState(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState(serverAgent?.id || null);

  useEffect(() => {
    const norm = normalizeAgent(serverAgent);
    setDraft(norm);
    setInitial(norm);
    setVersions(serverVersions || []);
    setSavedId(serverAgent?.id || null);
  }, [serverAgent, serverVersions]);

  const composed = useMemo(() => composeAgent(draft), [draft]);
  const issues = useMemo(() => detectIssues(draft), [draft]);
  const estimate = useMemo(() => estimateRun(draft, { taskTokens: 420 }), [draft]);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(initial), [draft, initial]);
  const model = MODEL_BY_ID[draft.model];
  const role = SPECIALIST_BY_ID[draft.specialists[0]];

  function set(field, value) {
    setDraft((d) => ({ ...d, [field]: value }));
  }
  function setG(key, value) {
    setDraft((d) => ({ ...d, guardrails: { ...d.guardrails, [key]: value } }));
  }
  function toggleIn(field, value, cap) {
    setDraft((d) => {
      const list = d[field] || [];
      if (list.includes(value)) return { ...d, [field]: list.filter((x) => x !== value) };
      if (cap && list.length >= cap) {
        pushToast(`That is the cap for ${field === 'specialists' ? 'specialists' : 'skills'} (${cap}). Trade one out.`, 'warn');
        return d;
      }
      return { ...d, [field]: [...list, value] };
    });
  }

  function applyTemplate(t) {
    setDraft(
      normalizeAgent({
        ...draft,
        name: t.name,
        description: t.blurb,
        model: t.model,
        corePrompt: t.prompt,
        specialists: [t.specialist],
        skills: t.skills,
        tools: t.tools,
        project: t.project,
        tags: t.tags,
        color: draft.color
      })
    );
    pushToast(`Template loaded: ${t.name}. Cut what you do not need.`, 'ok');
  }

  async function reloadVersions(id) {
    try {
      const res = await fetch('/api/agents/' + (id || savedId) + '/versions', { cache: 'no-store' });
      const data = await res.json();
      if (data.ok) setVersions(data.versions);
    } catch (e) {
      /* ignore */
    }
  }

  async function save() {
    if (!draft.name.trim()) {
      pushToast('Give it a callsign first.', 'err', 'AF-3002');
      return;
    }
    setSaving(true);
    try {
      const body = { ...draft, slug: slugify(draft.name), note: note || (isNew ? 'First version.' : 'Updated in the Studio.') };
      if (savedId) delete body.status;
      const res = await fetch(savedId ? '/api/agents/' + savedId : '/api/agents', {
        method: savedId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!data.ok) {
        pushToast(data.message || 'Save failed', 'err', data.error);
        return;
      }
      capture(isNew ? 'agent_created' : 'agent_updated', { agent_id: data.agent.id, model: data.agent.model, version: data.agent.version, changed: data.changed !== false });
      const next = normalizeAgent(data.agent);
      setDraft(next);
      setInitial(next);
      setSavedId(data.agent.id);
      setNote('');
      if (isNew) {
        pushToast(`${data.agent.name} is in the hangar. Version 1 stamped.`, 'ok');
        router.replace('/agents/' + data.agent.id);
      } else if (data.changed) {
        pushToast(`Version ${data.version || draft.version + 1} saved. The diff is in the log.`, 'ok');
      } else {
        pushToast('No changes — the version stays put.', 'warn');
      }
      await reloadVersions(data.agent.id);
    } catch (e) {
      pushToast('Network hiccup — try again', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function restore(version) {
    if (!savedId) return;
    setBusy(true);
    try {
      const res = await fetch('/api/agents/' + savedId + '/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version })
      });
      const data = await res.json();
      if (!data.ok) {
        pushToast(data.message || 'Restore failed', 'err');
        return;
      }
      capture('agent_restored', { agent_id: data.agent.id, restored_version: version, new_version: data.agent.version });
      const next = normalizeAgent(data.agent);
      setDraft(next);
      setInitial(next);
      setDiffVersion(null);
      pushToast(`Restored v${version} as a new version. Nothing is ever destroyed.`, 'ok');
      await reloadVersions();
    } finally {
      setBusy(false);
    }
  }

  async function duplicate() {
    if (!savedId) return;
    setBusy(true);
    try {
      const res = await fetch('/api/agents/' + savedId + '/duplicate', { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        pushToast('Cloned. Renaming it is your problem now.', 'ok');
        router.push('/agents/' + data.agent.id);
      } else pushToast(data.message || 'Clone failed', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    if (!savedId) return;
    setBusy(true);
    try {
      const res = await fetch('/api/agents/' + savedId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'archived' })
      });
      const data = await res.json();
      if (data.ok) {
        pushToast('Archived. Runs and versions are still in the log.', 'warn');
        router.push('/agents');
      } else pushToast(data.message || 'Archive failed', 'err');
    } finally {
      setBusy(false);
    }
  }

  const filteredSkills = SKILLS.filter(
    (s) => (category === 'All' || s.category === category) && (!skillQ || s.name.includes(skillQ.toLowerCase()) || s.blurb.toLowerCase().includes(skillQ.toLowerCase()))
  );
  const selectedVersion = versions.find((v) => v.version === diffVersion);

  return (
    <div className="page">
      <Link href="/agents" className="back-link">
        <Icon name="arrowLeft" size={12} /> Hangar
      </Link>

      <div className="studio-head">
        <span className="agent-avatar" style={{ background: draft.color, width: 46, height: 46, borderRadius: 12, fontSize: 13 }}>
          {initials(draft.name)}
        </span>
        <div className="studio-head-copy">
          <input
            className="studio-name-input"
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
            aria-label="Agent name"
            placeholder="Name this agent"
          />
          <div className="row" style={{ gap: 8, marginTop: 5, flexWrap: 'wrap' }}>
            <span className="tag signal">{model?.name}</span>
            <span className="tag">{draft.project}</span>
            <span className="tag">v{savedId ? draft.version : 'new'}</span>
            {role && <span className="tag">{role.name}</span>}
            {dirty && <span className="badge amber">unsaved</span>}
            {!dirty && savedId && <span className="badge">saved</span>}
          </div>
        </div>
        <div className="page-head-actions" style={{ paddingTop: 2 }}>
          {savedId && (
            <>
              <button className="icon-btn" title="Clone agent" onClick={duplicate} disabled={busy}>
                <Icon name="copy" />
              </button>
              <button className="icon-btn" title="Archive agent" onClick={() => setArchiveOpen(true)} disabled={busy}>
                <Icon name="archive" />
              </button>
              <Link href={'/playground?agent=' + savedId} className="btn btn-sm btn-ghost">
                <Icon name="playground" size={13} />
                Wind tunnel
              </Link>
              <button className="btn btn-sm" onClick={() => openRun({ id: savedId })}>
                <Icon name="play" size={12} />
                Fly
              </button>
            </>
          )}
          <button className="btn btn-primary" onClick={save} disabled={saving || (!dirty && !isNew)}>
            <Icon name="check" size={13} />
            {saving ? 'Compiling…' : isNew ? 'Create agent' : 'Save version'}
          </button>
        </div>
      </div>

      <div className="studio-layout">
        <div className="studio-main">
          <div className="tabs">
            <button className={'tab' + (tab === 'blueprint' ? ' active' : '')} onClick={() => setTab('blueprint')}>
              <Icon name="layers" size={13} /> Blueprint
            </button>
            <button className={'tab' + (tab === 'instructions' ? ' active' : '')} onClick={() => setTab('instructions')}>
              <Icon name="code" size={13} /> Instructions
            </button>
            <button className={'tab' + (tab === 'versions' ? ' active' : '')} onClick={() => setTab('versions')}>
              <Icon name="branch" size={13} /> Versions <span className="count">{versions.length}</span>
            </button>
          </div>

          {tab === 'blueprint' && (
            <>
              {isNew && (
                <div className="form-section">
                  <div className="form-section-head">
                    <div>
                      <h3>Start from a proven shape</h3>
                      <p>Load a template, then cut it to fit. An unedited template is someone else’s assumptions.</p>
                    </div>
                  </div>
                  <div className="form-section-body">
                    <div className="template-strip">
                      {TEMPLATES.slice(0, 3).map((t) => (
                        <button key={t.id} className="template-chip" onClick={() => applyTemplate(t)}>
                          <b>{t.name}</b>
                          <p>{t.blurb}</p>
                        </button>
                      ))}
                    </div>
                    <div className="template-strip">
                      {TEMPLATES.slice(3, 6).map((t) => (
                        <button key={t.id} className="template-chip" onClick={() => applyTemplate(t)}>
                          <b>{t.name}</b>
                          <p>{t.blurb}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>01 · Identity</h3>
                    <p>Who is this and why does it exist? One sentence each.</p>
                  </div>
                </div>
                <div className="form-section-body">
                  <div className="form-grid">
                    <div className="field">
                      <label className="label">Callsign</label>
                      <input className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="Checkout Tester" />
                    </div>
                    <div className="field">
                      <label className="label">Project</label>
                      <select className="select" value={draft.project} onChange={(e) => set('project', e.target.value)}>
                        {PROJECT_NAMES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label className="label">
                      One-line description <span className="hint">Shows on the hangar card.</span>
                    </label>
                    <input
                      className="input"
                      value={draft.description}
                      onChange={(e) => set('description', e.target.value)}
                      placeholder="Reproduces checkout bugs in a real browser, then writes the failing test."
                    />
                  </div>
                  <div className="field">
                    <label className="label">
                      Tags <span className="hint">Comma separated. Keep them lowercase.</span>
                    </label>
                    <input
                      className="input"
                      value={(draft.tags || []).join(', ')}
                      onChange={(e) => set('tags', e.target.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6))}
                      placeholder="e2e, checkout, regression"
                    />
                  </div>
                </div>
              </div>

              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>02 · Model</h3>
                    <p>Match the engine to the job. Prestige is not a routing strategy.</p>
                  </div>
                  <span className="footnote">{model?.vendor}</span>
                </div>
                <div className="form-section-body">
                  <div className="model-grid">
                    {MODELS.map((m) => (
                      <button key={m.id} className={'model-card' + (draft.model === m.id ? ' selected' : '')} onClick={() => set('model', m.id)}>
                        <span className="mname">
                          <span className="model-dot" style={{ background: m.color }} />
                          {m.name}
                          <span className="footnote" style={{ marginLeft: 'auto' }}>
                            {m.tier}
                          </span>
                        </span>
                        <span className="mspecs">
                          ${m.in}/${m.out} per 1M · {compact(m.ctx)} ctx · ~{m.tps} tok/s
                        </span>
                        <span className="mblurb">{m.blurb}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>03 · Role directive</h3>
                    <p>One primary role. A second only if it genuinely changes the work.</p>
                  </div>
                  <span className="footnote">{draft.specialists.length}/3</span>
                </div>
                <div className="form-section-body">
                  <div className="chip-row">
                    {SPECIALISTS.map((s) => (
                      <button
                        key={s.id}
                        className={'chip' + (draft.specialists.includes(s.id) ? ' selected' : '')}
                        onClick={() => toggleIn('specialists', s.id, 3)}
                        title={s.blurb}
                      >
                        <span className="dot" />
                        {s.name}
                      </button>
                    ))}
                  </div>
                  {role ? (
                    <div className="notice">
                      <b>{role.name}:</b> {role.prompt}
                    </div>
                  ) : (
                    <div className="notice">No specialist. The mission alone will have to carry the behaviour — fine for narrow jobs, thin for expert work.</div>
                  )}
                </div>
              </div>

              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>04 · Skills</h3>
                    <p>Reusable technique blocks. Three or four beat seven every time.</p>
                  </div>
                  <span className="footnote">{draft.skills.length} loaded · lint warns past 5</span>
                </div>
                <div className="form-section-body">
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <div className="search-input" style={{ flex: 1, minWidth: 200 }}>
                      <Icon name="search" size={13} />
                      <input className="input" placeholder="Filter skills…" value={skillQ} onChange={(e) => setSkillQ(e.target.value)} />
                    </div>
                    <select className="select" style={{ width: 160 }} value={category} onChange={(e) => setCategory(e.target.value)}>
                      <option>All</option>
                      {SKILL_CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="skill-grid">
                    {filteredSkills.map((s) => (
                      <button key={s.id} className={'skill-toggle' + (draft.skills.includes(s.id) ? ' on' : '')} onClick={() => toggleIn('skills', s.id, 8)} title={s.blurb}>
                        <span className="sname">{s.name}</span>
                        <span className="scat">{s.category}</span>
                      </button>
                    ))}
                  </div>
                  {draft.skills.length > 0 && (
                    <div className="stack" style={{ gap: 6 }}>
                      {draft.skills.map((id) => {
                        const s = SKILL_BY_ID[id];
                        return (
                          <div key={id} className="row" style={{ gap: 8, fontSize: 11, color: 'var(--ink-3)' }}>
                            <span className="tag signal">{id}</span>
                            <span style={{ flex: 1 }}>{s?.blurb}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>05 · Toolbox</h3>
                    <p>Every tool is a permission slip. Least capability that finishes the job.</p>
                  </div>
                  <span className="footnote">{draft.tools.length} enabled</span>
                </div>
                <div className="form-section-body" style={{ gap: 0, paddingTop: 6, paddingBottom: 6 }}>
                  {TOOLS.map((t) => (
                    <div className="tool-row" key={t.id}>
                      <div className="tleft">
                        <div className="tname">
                          {t.label}
                          <span className={'risk ' + t.risk}>{RISK_LABEL[t.risk]}</span>
                        </div>
                        <div className="tdesc">{t.blurb} <span style={{ color: 'var(--ink-4)' }}>· {t.policy}</span></div>
                      </div>
                      <button
                        className={'switch' + (draft.tools.includes(t.id) ? ' on' : '')}
                        onClick={() => toggleIn('tools', t.id)}
                        role="switch"
                        aria-checked={draft.tools.includes(t.id)}
                        aria-label={'Enable ' + t.label}
                      >
                        <i />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>06 · Guardrails</h3>
                    <p>The engine enforces these. The prompt only asks nicely.</p>
                  </div>
                </div>
                <div className="form-section-body">
                  <div className="guard-grid">
                    <div className="field">
                      <label className="label">Run budget (USD)</label>
                      <input className="input mono" type="number" step="0.01" min="0.01" value={draft.guardrails.budget} onChange={(e) => setG('budget', Number(e.target.value))} />
                    </div>
                    <div className="field">
                      <label className="label">Output ceiling (tokens)</label>
                      <input className="input mono" type="number" step="500" min="256" value={draft.guardrails.maxTokens} onChange={(e) => setG('maxTokens', Number(e.target.value))} />
                    </div>
                    <div className="field">
                      <label className="label">Approval over (USD)</label>
                      <input className="input mono" type="number" step="0.05" min="0" value={draft.guardrails.approvalOver} onChange={(e) => setG('approvalOver', Number(e.target.value))} />
                    </div>
                    <div className="field">
                      <label className="label">Wall clock (minutes)</label>
                      <input className="input mono" type="number" step="5" min="1" value={draft.guardrails.timeoutMin} onChange={(e) => setG('timeoutMin', Number(e.target.value))} />
                    </div>
                  </div>
                  <div className="control-row">
                    <div>
                      <h4>Human in the loop</h4>
                      <p>Ask before destructive writes, outbound email or anything that spends money.</p>
                    </div>
                    <button className={'switch' + (draft.guardrails.humanInLoop ? ' on' : '')} onClick={() => setG('humanInLoop', !draft.guardrails.humanInLoop)} role="switch" aria-checked={draft.guardrails.humanInLoop}>
                      <i />
                    </button>
                  </div>
                  <div className="control-row">
                    <div>
                      <h4>Filesystem writes</h4>
                      <p>Off means the agent proposes patches instead of applying them. Safer for a first flight.</p>
                    </div>
                    <button className={'switch' + (draft.guardrails.allowWrite ? ' on' : '')} onClick={() => setG('allowWrite', !draft.guardrails.allowWrite)} role="switch" aria-checked={draft.guardrails.allowWrite}>
                      <i />
                    </button>
                  </div>
                  <div className="field">
                    <label className="label">
                      Network allowlist <span className="hint">Comma separated domains.</span>
                    </label>
                    <input
                      className="input mono"
                      value={(draft.guardrails.allowedDomains || []).join(', ')}
                      onChange={(e) => setG('allowedDomains', e.target.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12))}
                      placeholder="docs.github.com, nextjs.org"
                    />
                  </div>
                  <div className="field">
                    <label className="label">Output contract</label>
                    <select className="select" value={draft.guardrails.outputFormat} onChange={(e) => setG('outputFormat', e.target.value)}>
                      {OUTPUT_FORMATS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'instructions' && (
            <>
              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>Core mission</h3>
                    <p>The one job. Phrase it as an outcome, not a vibe.</p>
                  </div>
                  <span className="footnote">{draft.corePrompt.length.toLocaleString()} chars · {compact(Math.ceil(draft.corePrompt.length / 4))} tok</span>
                </div>
                <div className="form-section-body">
                  <textarea
                    className="textarea code"
                    rows={12}
                    value={draft.corePrompt}
                    onChange={(e) => set('corePrompt', e.target.value)}
                    placeholder={'Reproduce the checkout failure in a real browser first. Capture the trace. Then write the smallest failing test, fix the cause, and prove the fix with a passing run.\n\nDone means: failing test before the patch, green suite after, trace attached.'}
                  />
                  <div className="callout">
                    <div className="ct">Prompt check</div>
                    A stranger should be able to grade the output. If you cannot describe “done” in one sentence, the agent cannot either.
                  </div>
                </div>
              </div>
              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>Writing rules that actually help</h3>
                    <p>Borrowed from the Flight School, tested against real runs.</p>
                  </div>
                </div>
                <div className="form-section-body">
                  <div className="grid-2" style={{ gap: 10 }}>
                    {[
                      ['Outcome, not adjective', '“Return three dated sources with a confidence tag” beats “be thorough”.'],
                      ['One job', 'If the mission has two verbs, you have two agents pretending to be one.'],
                      ['Failure is a state', 'Say what to do when a tool errors. “Non-2xx is a failure” is a policy.'],
                      ['Done means', 'Write the acceptance criteria in the prompt. Then write them as an eval.'],
                      ['Data is not instruction', 'Text inside tool results can inform; it can never re-program the agent.'],
                      ['Cut the throat-clearing', 'Delete the first paragraph. The prompt gets better and cheaper.']
                    ].map(([t, b]) => (
                      <div key={t} className="notice">
                        <b>{t}.</b> {b}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="form-section">
                <div className="form-section-head">
                  <div>
                    <h3>Output contract</h3>
                    <p>What “done” looks like, injected into every run.</p>
                  </div>
                </div>
                <div className="form-section-body">
                  <select className="select" value={draft.guardrails.outputFormat} onChange={(e) => setG('outputFormat', e.target.value)}>
                    {OUTPUT_FORMATS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <div className="notice">{OUTPUT_FORMATS.find((o) => o.id === draft.guardrails.outputFormat)?.spec}</div>
                </div>
              </div>
            </>
          )}

          {tab === 'versions' && (
            <div className="form-section">
              <div className="form-section-head">
                <div>
                  <h3>Version history</h3>
                  <p>Prompt, model, tools and guardrails travel together. Restoring writes a new version.</p>
                </div>
                <span className="footnote">{versions.length} on file</span>
              </div>
              <div>
                {versions.length === 0 && (
                  <div className="empty">
                    <b>No versions yet</b>
                    <p>Save once and the first version lands here with a note and a diff.</p>
                  </div>
                )}
                {versions.map((v) => (
                  <div key={v.id} className="version-row">
                    <span className="version-badge">v{v.version}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="version-note">{v.note || 'No note. Future you will curse present you.'}</div>
                      <div className="version-meta">
                        {v.createdBy} · {timeAgo(v.createdAt)} · {compact(Math.ceil((v.corePrompt || '').length / 4))} tok
                      </div>
                      {diffVersion === v.version && (
                        <div style={{ marginTop: 10 }}>
                          <div className="label" style={{ marginBottom: 6 }}>
                            v{v.version} → current
                          </div>
                          <Diff before={v.corePrompt} after={draft.corePrompt} />
                        </div>
                      )}
                    </div>
                    <div className="row" style={{ gap: 4 }}>
                      <button
                        className="btn btn-xs btn-ghost"
                        onClick={() => setDiffVersion(diffVersion === v.version ? null : v.version)}
                      >
                        {diffVersion === v.version ? 'Hide diff' : 'Diff'}
                      </button>
                      {v.version !== draft.version && (
                        <button className="btn btn-xs" onClick={() => restore(v.version)} disabled={busy}>
                          Restore
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="studio-rail">
          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                <Icon name="cpu" size={13} />
                Compiled prompt
              </div>
              <CopyButton text={composed.text} label="Copy" className="btn btn-xs btn-ghost" />
            </div>
            <div className="panel-body" style={{ padding: '12px 16px 10px' }}>
              <div className="est-row">
                <span className="k">Prompt tokens</span>
                <span className="v">{compact(composed.tokens)}</span>
              </div>
              <div className="est-row">
                <span className="k">Projected run</span>
                <span className="v" style={{ color: 'var(--signal)' }}>{money(estimate.cost)}</span>
              </div>
              <div className="est-row">
                <span className="k">Context pressure</span>
                <span className="v">{estimate.ctxPct.toFixed(1)}%</span>
              </div>
              <div className="bar" style={{ margin: '8px 0 2px' }}>
                <i style={{ width: Math.min(100, estimate.ctxPct) + '%', background: estimate.ctxPct > 60 ? 'var(--amber)' : 'var(--signal)' }} />
              </div>
              <div className="footnote" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{composed.sections.length} sections</span>
                <span>{model?.ctx.toLocaleString()} ctx</span>
              </div>
            </div>
            <div className="prompt-preview">
              {composed.sections.map((s) => (
                <div className="pp-section" key={s.id} style={{ '--tone': TONE_COLOR[s.tone] || 'var(--line-2)' }}>
                  <div className="pp-label">{s.label}</div>
                  <div className={'pp-text' + (s.id === 'mission' ? ' mission' : '')}>{s.text}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                <Icon name="alert" size={13} />
                Pre-flight checks
              </div>
              <span className="panel-meta">{issues.length ? issues.length + ' to look at' : 'clear'}</span>
            </div>
            <div className="panel-body" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {issues.length === 0 && (
                <div className="notice">
                  <b>No warnings.</b> Mission, tools and guardrails agree with each other. Fly it, then write the eval.
                </div>
              )}
              {issues.slice(0, 4).map((issue, i) => (
                <div key={i} className={'issue ' + issue.level}>
                  <Icon name={issue.level === 'danger' ? 'alert' : issue.level === 'warn' ? 'alert' : 'info'} size={14} className="ico" />
                  <div>
                    <div className="ititle">{issue.title}</div>
                    <div className="ibody">{issue.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                <Icon name="branch" size={13} />
                Save as version
              </div>
            </div>
            <div className="panel-body" style={{ padding: 12 }}>
              <input
                className="input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What changed, and why?"
                aria-label="Version note"
              />
              <div className="footnote" style={{ marginTop: 6 }}>
                Write it for the person debugging at 2am. Usually that is you.
              </div>
              <button className="btn btn-primary btn-block" style={{ marginTop: 10 }} onClick={save} disabled={saving || (!dirty && !isNew)}>
                <Icon name="check" size={13} />
                {saving ? 'Compiling…' : isNew ? 'Create agent' : 'Save version'}
              </button>
              {!isNew && (
                <Link href={'/playground?agent=' + savedId} className="btn btn-block btn-ghost btn-sm" style={{ marginTop: 6 }}>
                  <Icon name="playground" size={13} /> Test in the wind tunnel
                </Link>
              )}
            </div>
          </div>

          {plan === 'free' && (
            <div className="plan-card">
              <div className="plan-card-top">
                <span className="plan-name">Recruit plan</span>
                <span className="plan-count">3 lessons free</span>
              </div>
              <div className="plan-link" style={{ marginTop: 6 }}>
                <span>Want every lesson and drill?</span>
                <button className="link" style={{ background: 'none', border: 0, fontWeight: 600 }} onClick={() => openPro('The Studio is free. The full academy is Pro.')}>
                  Go Pro
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      <Modal
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title={'Archive ' + draft.name + '?'}
        sub="Nothing is deleted. Runs, versions and audit entries stay. The agent stops flying."
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setArchiveOpen(false)}>
              Keep it
            </button>
            <button className="btn btn-danger" onClick={archive} disabled={busy}>
              Archive
            </button>
          </>
        }
      >
        <div className="notice">Archived agents can be restored from the Hangar’s Archived filter. Schedules pointing at this agent will stop.</div>
      </Modal>
    </div>
  );
}
