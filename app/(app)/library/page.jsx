'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel, SectionHead, Empty } from '@/components/ui/Primitives';
import { SearchInput, Modal } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { SKILLS, SPECIALISTS, TEMPLATES, SKILL_BY_ID, SPECIALIST_BY_ID, MODEL_BY_ID, PROJECT_NAMES } from '@/lib/constants';

const TABS = [
  { id: 'templates', label: 'Templates' },
  { id: 'skills', label: 'Skills' },
  { id: 'specialists', label: 'Specialists' }
];

export default function LibraryPage() {
  const { agents, pushToast } = useFleet();
  const router = useRouter();
  const [tab, setTab] = useState('templates');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [install, setInstall] = useState(null);
  const [busy, setBusy] = useState(false);

  const activeAgents = agents.filter((a) => a.status !== 'archived');
  const needle = q.trim().toLowerCase();

  const templates = TEMPLATES.filter((t) => !needle || (t.name + ' ' + t.blurb + ' ' + t.tags.join(' ')).toLowerCase().includes(needle));
  const skills = SKILLS.filter(
    (s) => (category === 'All' || s.category === category) && (!needle || (s.name + ' ' + s.blurb + ' ' + s.category).toLowerCase().includes(needle))
  );
  const specialists = SPECIALISTS.filter((s) => !needle || (s.name + ' ' + s.blurb).toLowerCase().includes(needle));

  const usage = useMemo(() => {
    const skillUse = {};
    const specUse = {};
    agents.forEach((a) => {
      (a.skills || []).forEach((id) => (skillUse[id] = (skillUse[id] || 0) + 1));
      (a.specialists || []).forEach((id) => (specUse[id] = (specUse[id] || 0) + 1));
    });
    return { skillUse, specUse };
  }, [agents]);

  async function installTo(agent) {
    if (!install) return;
    setBusy(true);
    try {
      const isSkill = install.kind === 'skill';
      const current = isSkill ? agent.skills || [] : agent.specialists || [];
      if (current.includes(install.item.id)) {
        pushToast(`${install.item.name} is already on ${agent.name}.`, 'warn');
        setInstall(null);
        return;
      }
      const body = isSkill ? { skills: [...current, install.item.id] } : { specialists: [...current, install.item.id] };
      const res = await fetch('/api/agents/' + agent.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, note: `Installed ${install.item.name} from the library.` })
      });
      const data = await res.json();
      if (!data.ok) {
        pushToast(data.message || 'Install failed', 'err', data.error);
        return;
      }
      pushToast(`${install.item.name} installed on ${agent.name}. The compiler added it to the prompt.`, 'ok');
      setInstall(null);
    } catch (e) {
      pushToast('Network hiccup', 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHead
        eyebrow="Library · skills, specialists, templates"
        title={
          <>
            Borrow the <em>good parts.</em>
          </>
        }
        lede="Skills are prompt fragments with a point of view. Specialists are role directives. Templates bundle both plus tools and guardrails. Install, then cut what you do not need."
        actions={
          <Link href="/agents/new" className="btn btn-primary">
            <Icon name="plus" size={14} /> Start from scratch
          </Link>
        }
      />

      <div className="filter-bar">
        <div className="seg" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <SearchInput value={q} onChange={setQ} placeholder={'Search ' + tab + '…'} />
        {tab === 'skills' && (
          <select className="select" style={{ width: 160 }} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter category">
            <option>All</option>
            {['Engineering', 'Data', 'Research', 'Growth', 'Ops', 'Safety'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
        <span className="footnote" style={{ marginLeft: 'auto' }}>
          {tab === 'templates' ? templates.length + ' templates' : tab === 'skills' ? skills.length + ' skills' : specialists.length + ' specialists'}
        </span>
      </div>

      {tab === 'templates' && (
        <>
          <div className="library-grid">
            {templates.map((t) => {
              const spec = SPECIALIST_BY_ID[t.specialist];
              return (
                <article className="lib-card" key={t.id}>
                  <div className="lname">
                    {t.name}
                    <span className="badge signal" style={{ marginLeft: 'auto' }}>
                      official
                    </span>
                  </div>
                  <p className="ldesc">{t.blurb}</p>
                  <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                    {spec && <span className="tag signal">{spec.name}</span>}
                    <span className="tag">{MODEL_BY_ID[t.model]?.name || t.model}</span>
                    {t.tags.map((tag) => (
                      <span className="tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="lfoot">
                    <span>{t.skills.length} skills</span>
                    <span>·</span>
                    <span>cap {money(t.budget)}</span>
                    <button className="btn btn-xs btn-primary" onClick={() => router.push('/agents/new?template=' + t.id)}>
                      Use template →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {templates.length === 0 && <Empty icon="library" title="No templates match" body="Try a broader search. The library is curated, not infinite." />}
          <div className="notice" style={{ marginTop: 16 }}>
            <b>Templates are starting points.</b> They load a role, skills, tools and guardrails into the Studio — nothing is installed until you
            create the agent. Cut a skill, drop a tool, rename it. That is the job.
          </div>
        </>
      )}

      {tab === 'skills' && (
        <>
          <div className="library-grid">
            {skills.map((s) => (
              <article className="lib-card" key={s.id}>
                <div className="lname">
                  <Icon name="code" size={13} style={{ color: 'var(--signal)' }} />
                  {s.name}
                  <span className="rating" style={{ marginLeft: 'auto' }}>
                    ★ {s.rating.toFixed(1)}
                  </span>
                </div>
                <p className="ldesc">{s.blurb}</p>
                <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                  <span className="tag">{s.category}</span>
                  {s.suggests.slice(0, 3).map((t) => (
                    <span className="tag" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
                <div className="lfoot">
                  <span>{(s.installs / 1000).toFixed(1)}k installs</span>
                  <span>·</span>
                  <span>{usage.skillUse[s.id] || 0} in your fleet</span>
                  <button className="btn btn-xs" onClick={() => setInstall({ kind: 'skill', item: s })} disabled={!activeAgents.length}>
                    Install →
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!activeAgents.length && (
            <div className="notice" style={{ marginTop: 14 }}>
              You need an agent before you can install a skill. <Link href="/agents/new" className="link">Build one first →</Link>
            </div>
          )}
        </>
      )}

      {tab === 'specialists' && (
        <div className="library-grid">
          {specialists.map((s) => {
            const used = usage.specUse[s.id] || 0;
            return (
              <article className="lib-card" key={s.id}>
                <div className="lname">
                  <Icon name="agents" size={13} style={{ color: 'var(--signal)' }} />
                  {s.name}
                </div>
                <p className="ldesc">{s.blurb}</p>
                <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                  {s.skills.map((skill) => (
                    <span className="tag" key={skill}>
                      {skill}
                    </span>
                  ))}
                </div>
                <div className="lfoot">
                  <span>{(s.installs / 1000).toFixed(1)}k installs</span>
                  <span>·</span>
                  <span>{used} in your fleet</span>
                  <button className="btn btn-xs" onClick={() => setInstall({ kind: 'specialist', item: s })} disabled={!activeAgents.length}>
                    Install →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(install)}
        onClose={() => setInstall(null)}
        title={'Install ' + (install?.item?.name || '')}
        sub="Pick the agent that should get this. It becomes a new version with a diff."
        footer={
          <button className="btn btn-ghost" onClick={() => setInstall(null)}>
            Cancel
          </button>
        }
      >
        {install && (
          <>
            <div className="notice" style={{ marginBottom: 12 }}>
              <b>{install.item.name}</b> {install.kind === 'skill' ? 'adds a technique block to the compiled prompt.' : 'adds a role directive to the compiled prompt.'}{' '}
              It does not enable tools by itself — the Studio will warn if a required tool is off.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {activeAgents.map((a) => (
                <button key={a.id} className="agent-pick" onClick={() => installTo(a)} disabled={busy}>
                  <span className="agent-avatar" style={{ width: 28, height: 28, borderRadius: 8, background: a.color, fontSize: 9 }}>
                    {a.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span className="ap-name" style={{ display: 'block' }}>
                      {a.name}
                    </span>
                    <span className="ap-meta">
                      {(install.kind === 'skill' ? a.skills : a.specialists || []).includes(install.item.id) ? 'already installed · will skip' : 'v' + a.version + ' → v' + (a.version + 1)}
                    </span>
                  </span>
                  <Icon name="plus" size={13} style={{ marginLeft: 'auto', color: 'var(--ink-3)' }} />
                </button>
              ))}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

function money(v) {
  return '$' + Number(v || 0).toFixed(2);
}
