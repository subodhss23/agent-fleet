'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel, SectionHead } from '@/components/ui/Primitives';
import { Segmented, Modal } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { money } from '@/lib/format';
import { PLANS, MODELS } from '@/lib/constants';

export default function SettingsClient({ integrations }) {
  const { user, plan, settings, theme, setTheme, openPro, pushToast, startTour, openPalette } = useFleet();
  const router = useRouter();
  const [form, setForm] = useState({
    workspaceName: settings.workspaceName || 'Fleet Command',
    spendCap: settings.spendCap || 25,
    concurrency: settings.concurrency || 4,
    approvalThreshold: settings.approvalThreshold || 0.35,
    ambient: settings.ambient !== false,
    retention: settings.retention || '90d',
    residency: settings.residency || 'us-east-1',
    piiScrub: settings.piiScrub !== false
  });
  const [saving, setSaving] = useState(null);
  const [signOutOpen, setSignOutOpen] = useState(false);

  useEffect(() => {
    setForm((f) => ({
      ...f,
      workspaceName: settings.workspaceName ?? f.workspaceName,
      spendCap: settings.spendCap ?? f.spendCap,
      concurrency: settings.concurrency ?? f.concurrency,
      approvalThreshold: settings.approvalThreshold ?? f.approvalThreshold,
      ambient: settings.ambient !== false,
      retention: settings.retention ?? f.retention,
      residency: settings.residency ?? f.residency,
      piiScrub: settings.piiScrub !== false
    }));
  }, [settings]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function save(section, patch) {
    setSaving(section);
    try {
      const res = await fetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'settings', patch })
      });
      const data = await res.json();
      if (!data.ok) pushToast(data.message || 'Settings did not stick', 'err', data.error);
      else pushToast('Saved. The engine enforces the new numbers on the next tick.', 'ok');
    } catch (e) {
      pushToast('Network hiccup', 'err');
    } finally {
      setSaving(null);
    }
  }

  function exportWorkspace() {
    const payload = {
      exportedAt: new Date().toISOString(),
      user: { name: user?.name, email: user?.email, plan },
      settings: form,
      integrations
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agent-fleet_workspace.json';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Workspace export downloaded.', 'ok');
  }

  async function signOut() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      /* ignore */
    }
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="page">
      <PageHead
        eyebrow="Settings · workspace, key, integrations"
        title={
          <>
            Cockpit <em>config.</em>
          </>
        }
        lede="Guardrails are enforced server-side, not suggested in the prompt. Change them here and the scheduler obeys on the next tick."
        actions={
          <button className="btn btn-ghost" onClick={startTour}>
            <Icon name="help" size={14} /> Replay the tour
          </button>
        }
      />

      <div className="split-rev" style={{ gap: 18 }}>
        <div className="stack" style={{ gap: 16 }}>
          <Panel title="Account" icon="agents">
            <div className="row" style={{ gap: 13 }}>
              <span className="avatar lg">{user?.avatar || 'DP'}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{user?.name || 'Demo Pilot'}</div>
                <div className="footnote">{user?.email || 'demo@agentfleet.dev'}</div>
              </div>
              <span className={'badge ' + (plan === 'pro' ? 'signal' : '')}>{plan === 'pro' ? 'Fleet Pro' : 'Recruit'}</span>
            </div>
            <div className="divider" style={{ margin: '14px 0' }} />
            <div className="row-between">
              <div style={{ fontSize: 11.5, color: 'var(--ink-3)', maxWidth: 360 }}>
                {plan === 'pro' ? 'All twelve lessons, unlimited agents and 90-day retention.' : 'Three free lessons, six demo agents and a 7-day recorder window.'}
              </div>
              {plan === 'pro' ? (
                <span className="badge mint">active</span>
              ) : (
                <button className="btn btn-sm btn-primary" onClick={() => openPro('Unlock the full flight plan.')}>
                  <Icon name="zap" size={12} /> Upgrade
                </button>
              )}
            </div>
            <div className="divider" style={{ margin: '14px 0' }} />
            <div className="row-between">
              <span className="footnote">Authentication</span>
              <span className="badge">{integrations.google ? 'GOOGLE OAUTH' : 'DEMO SESSION'}</span>
            </div>
          </Panel>

          <Panel title="Guardrails" icon="shield" action={<span className="panel-meta">enforced by the engine</span>}>
            <div className="form-grid">
              <div className="field">
                <label className="label">Workspace name</label>
                <input className="input" value={form.workspaceName} onChange={(e) => update('workspaceName', e.target.value)} />
              </div>
              <div className="field">
                <label className="label">Daily spend cap (USD)</label>
                <input className="input mono" type="number" min="0.5" step="1" value={form.spendCap} onChange={(e) => update('spendCap', Number(e.target.value))} />
              </div>
              <div className="field">
                <label className="label">Concurrency slots</label>
                <input className="input mono" type="number" min="1" max="8" value={form.concurrency} onChange={(e) => update('concurrency', Number(e.target.value))} />
              </div>
              <div className="field">
                <label className="label">Approval threshold (USD)</label>
                <input className="input mono" type="number" min="0" step="0.05" value={form.approvalThreshold} onChange={(e) => update('approvalThreshold', Number(e.target.value))} />
              </div>
            </div>
            <div className="control-row" style={{ marginTop: 6 }}>
              <div>
                <h4>Ambient traffic</h4>
                <p>Let the engine launch light background runs when the fleet is quiet. Nice for demos; turn it off for a clean runway.</p>
              </div>
              <button className={'switch' + (form.ambient ? ' on' : '')} onClick={() => update('ambient', !form.ambient)} role="switch" aria-checked={form.ambient} aria-label="Toggle ambient traffic">
                <i />
              </button>
            </div>
            <div className="row" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
              <button
                className="btn btn-primary btn-sm"
                disabled={saving === 'guardrails'}
                onClick={() => save('guardrails', { workspaceName: form.workspaceName, spendCap: form.spendCap, concurrency: form.concurrency, approvalThreshold: form.approvalThreshold, ambient: form.ambient })}
              >
                {saving === 'guardrails' ? 'Saving…' : 'Save guardrails'}
              </button>
            </div>
          </Panel>

          <Panel title="Data & retention" icon="lock">
            <div className="field">
              <label className="label">Run telemetry retention</label>
              <select className="select" value={form.retention} onChange={(e) => update('retention', e.target.value)}>
                <option value="7d">7 days</option>
                <option value="30d">30 days</option>
                <option value="90d">90 days</option>
                <option value="1y">1 year</option>
              </select>
              <span className="footnote">The demo lets you move this freely. In production the plan enforces the ceiling — Recruit is 7 days.</span>
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label className="label">Data residency</label>
              <Segmented
                value={form.residency}
                onChange={(v) => update('residency', v)}
                options={[
                  { value: 'us-east-1', label: 'us-east-1' },
                  { value: 'eu-central-1', label: 'eu-central-1' }
                ]}
              />
              <span className="footnote">Applies to new runs. Existing telemetry stays where it was born.</span>
            </div>
            <div className="control-row">
              <div>
                <h4>PII & secret scrubber</h4>
                <p>Redact emails, keys and bearer tokens from run events before they hit the recorder.</p>
              </div>
              <button className={'switch' + (form.piiScrub ? ' on' : '')} onClick={() => update('piiScrub', !form.piiScrub)} role="switch" aria-checked={form.piiScrub} aria-label="Toggle PII scrubber">
                <i />
              </button>
            </div>
            <div className="row" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
              <button
                className="btn btn-primary btn-sm"
                disabled={saving === 'data'}
                onClick={() => save('data', { retention: form.retention, residency: form.residency, piiScrub: form.piiScrub })}
              >
                {saving === 'data' ? 'Saving…' : 'Save data policy'}
              </button>
            </div>
          </Panel>

          <Panel title="Integrations" icon="router" meta="environment-driven">
            {[
              { key: 'google', name: 'Google OAuth', on: integrations.google, env: 'GOOGLE_CLIENT_ID · GOOGLE_CLIENT_SECRET', note: 'Real Google sign-in. Without it, the demo session is used.' },
              { key: 'stripe', name: 'Stripe Checkout', on: integrations.stripe, env: 'STRIPE_SECRET_KEY · STRIPE_PRICE_ID', note: 'Fleet Pro subscription. Without it, upgrades are simulated.' },
              { key: 'posthog', name: 'PostHog', on: integrations.posthog, env: 'NEXT_PUBLIC_POSTHOG_KEY', note: 'Product analytics. No key, no tracking, no noise.' }
            ].map((row) => (
              <div className="control-row" key={row.key}>
                <div>
                  <h4>{row.name}</h4>
                  <p>{row.note}</p>
                  <span className="hash">{row.env}</span>
                </div>
                <span className={'badge ' + (row.on ? 'mint' : '')} style={{ flexShrink: 0 }}>
                  {row.on ? 'connected' : 'demo mode'}
                </span>
              </div>
            ))}
            <div className="footnote" style={{ marginTop: 10 }}>
              Keys live in the environment, never in the database. The app degrades to a fully working simulation without them.
            </div>
          </Panel>

          <Panel title="Providers" icon="cpu" meta="simulated execution">
            <p style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.6 }}>
              This build ships a local engine: model calls, token counts and tool results are synthesised so you can learn and demo without provider
              keys or a surprise invoice. The prompt compiler, guardrails, approvals, recorder and chargeback are real product surfaces.
            </p>
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Vendor</th>
                    <th>In / out per 1M</th>
                    <th>Context</th>
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <span className="row" style={{ gap: 6 }}>
                          <i style={{ width: 6, height: 6, borderRadius: 2, background: m.color }} />
                          {m.name}
                        </span>
                      </td>
                      <td className="dim">{m.vendor}</td>
                      <td className="num">
                        ${m.in} / ${m.out}
                      </td>
                      <td className="num">{(m.ctx / 1000).toFixed(0)}k</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="stack" style={{ gap: 16 }}>
          <Panel title="Appearance" icon="sun">
            <div className="row-between">
              <span style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>Theme</span>
              <Segmented
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'dark', label: 'Night shift' },
                  { value: 'light', label: 'Paper chart' }
                ]}
              />
            </div>
            <div className="footnote" style={{ marginTop: 8 }}>
              Same console, different light. The preference is stored locally and applied before first paint.
            </div>
          </Panel>

          <Panel title="Demo & walkthrough" icon="playground">
            <p style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.55 }}>
              This workspace is seeded with six agents and synthetic telemetry. Break it — that is what the demo is for.
            </p>
            <div className="stack" style={{ gap: 6, marginTop: 12 }}>
              <button className="btn btn-sm" onClick={startTour}>
                <Icon name="help" size={13} /> Replay the product tour
              </button>
              <Link href="/playground" className="btn btn-sm">
                <Icon name="playground" size={13} /> Open the wind tunnel
              </Link>
              <button className="btn btn-sm" onClick={openPalette}>
                <Icon name="command" size={13} /> Command palette
              </button>
            </div>
          </Panel>

          <Panel title="Plan" icon="zap">
            <div className="row-between">
              <div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{plan === 'pro' ? PLANS.pro.name : PLANS.free.name}</div>
                <div className="footnote">{plan === 'pro' ? '$24 / month · cancel anytime' : 'Free forever'}</div>
              </div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 600 }}>
                {plan === 'pro' ? '$24' : '$0'}
              </div>
            </div>
            {plan !== 'pro' && (
              <button className="btn btn-primary btn-block btn-sm" style={{ marginTop: 12 }} onClick={() => openPro('Unlock the academy and unlimited agents.')}>
                <Icon name="zap" size={12} /> Go Fleet Pro
              </button>
            )}
            <div className="footnote" style={{ marginTop: 8 }}>
              Demo upgrades apply instantly. With Stripe keys set, this opens a real Checkout session.
            </div>
          </Panel>

          <Panel title="Danger zone" icon="alert">
            <div className="stack" style={{ gap: 6 }}>
              <button className="btn btn-sm" onClick={exportWorkspace}>
                <Icon name="download" size={13} /> Export workspace JSON
              </button>
              <button className="btn btn-sm btn-danger" onClick={() => setSignOutOpen(true)}>
                <Icon name="logout" size={13} /> Sign out
              </button>
            </div>
            <div className="footnote" style={{ marginTop: 8 }}>
              No “delete everything” button yet — the database is local and disposable in demo mode. In production, workspace purge is a queued job with
              an audit entry and a grace period.
            </div>
          </Panel>

          <div className="footnote" style={{ textAlign: 'center', padding: '4px 0' }}>
            AGENT FLEET v2.0.0 · built for people who read the logs
          </div>
        </div>
      </div>

      <Modal
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        title="Sign out of Fleet Command?"
        sub="Demo data stays on disk. Your next sign-in lands back in this workspace."
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setSignOutOpen(false)}>
              Stay
            </button>
            <button className="btn btn-danger" onClick={signOut}>
              Sign out
            </button>
          </>
        }
      >
        <div className="notice">Session cookies are HTTP-only and signed. Signing out clears the cookie, not your agents.</div>
      </Modal>
    </div>
  );
}
