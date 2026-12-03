'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel, Kpi, Status, Empty, SectionHead } from '@/components/ui/Primitives';
import Icon from '@/components/ui/Icons';
import { money, clockLabel, dateLabel } from '@/lib/format';
import { capture } from '@/lib/analytics';

export default function ApprovalsPage() {
  const { runs, decisions, settings, kpis, pushToast, user } = useFleet();
  const [busy, setBusy] = useState(null);

  const pending = runs.filter((r) => r.status === 'pending_approval');
  const queued = runs.filter((r) => r.status === 'queued');
  const approved = decisions.filter((d) => (d.text || '').startsWith('approved')).length;

  async function decide(run, approve) {
    setBusy(run.id);
    try {
      const res = await fetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: approve ? 'approve' : 'deny', id: run.id })
      });
      const data = await res.json();
      if (!data.ok) pushToast(data.message || 'Decision did not record', 'err', data.error);
      else {
        capture('approval_decided', { decision: approve ? 'approved' : 'denied', run_id: run.id, estimate: run.cost });
        pushToast(approve ? `${run.agentName} approved — queued for a slot.` : `${run.agentName} denied. No tokens were spent.`, approve ? 'ok' : 'warn');
      }
    } catch (e) {
      pushToast('Network hiccup', 'err');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="page">
      <PageHead
        eyebrow="Approval gate · spend before it happens"
        title={
          <>
            Sign before it <em>burns.</em>
          </>
        }
        lede="Runs whose estimate crosses the workspace threshold wait here. No approval, no tokens. Denials are terminal, logged and visible in the audit trail."
        actions={
          <Link href="/settings" className="btn btn-ghost">
            <Icon name="settings" size={14} /> Threshold: {money(settings.approvalThreshold)}
          </Link>
        }
      />

      <div className="kpi-grid kpi-grid-4">
        <Kpi label="Pending" value={pending.length} delta="waiting on a human" icon="approvals" />
        <Kpi label="Queued behind" value={queued.length} delta="will start when a slot frees" icon="clock" />
        <Kpi label="Approved" value={approved} delta="in the decision log" icon="check" />
        <Kpi label="Gate" value={money(settings.approvalThreshold)} delta={`cap ${money(settings.spendCap)}`} icon="shield" />
      </div>

      <div className="section-head">
        <h2>Waiting on you</h2>
        <span className="meta">{pending.length} of {runs.length} runs in the window</span>
      </div>

      <Panel flush>
        {pending.length === 0 ? (
          <Empty
            icon="shield"
            title="All clear"
            body="No run is waiting for sign-off. The gate only opens when an estimate crosses the threshold — it is a routing rule, not a vibe."
            action={
              <Link href="/agents" className="btn btn-sm" style={{ marginTop: 6 }}>
                Fly something
              </Link>
            }
          />
        ) : (
          pending.map((run) => (
            <div className="approval-card" key={run.id}>
              <span className="agent-avatar" style={{ background: 'var(--panel-3)', color: 'var(--ink)', border: '1px solid var(--line)' }}>
                {run.agentName.slice(0, 2).toUpperCase()}
              </span>
              <div className="approval-main">
                <div className="approval-title">
                  {run.agentName}
                  <span className="badge amber">awaiting approval</span>
                  <span className="tag">{run.model}</span>
                  <span className="tag">v{run.version}</span>
                </div>
                <div className="approval-task">{run.task}</div>
                <div className="approval-meta">
                  <span>EST {money(run.cost, 3)}</span>
                  <span>PROJECT {run.project}</span>
                  <span>TRIGGER {run.trigger}</span>
                  <span>REQUESTED BY {user?.name || 'you'}</span>
                  <span>{clockLabel(run.startedAt)}</span>
                </div>
              </div>
              <div className="approval-actions">
                <button className="btn btn-sm btn-primary" onClick={() => decide(run, true)} disabled={busy === run.id}>
                  Approve
                </button>
                <button className="btn btn-sm btn-danger" onClick={() => decide(run, false)} disabled={busy === run.id}>
                  Deny
                </button>
              </div>
            </div>
          ))
        )}
      </Panel>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <Panel title="Recent decisions" icon="check" meta="live" flush>
          <div style={{ padding: '4px 16px' }}>
            {decisions.length === 0 && <p className="dim" style={{ fontSize: 12, padding: '14px 0' }}>No decisions yet this session.</p>}
            {decisions.slice(0, 8).map((d, i) => (
              <div className="decision" key={i}>
                <span className="dtime">
                  {new Date(d.ts).toDateString() === new Date().toDateString() ? clockLabel(d.ts) : dateLabel(d.ts)}
                </span>
                <span style={{ flex: 1 }}>
                  <b>{d.who}</b> {String(d.text || '').replace(/<[^>]*>/g, '')}
                </span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="How the gate works" icon="shield">
          <p style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
            The compiler estimates a run before it starts: prompt tokens plus task, projected output at 55% of the ceiling, priced on the model. If
            that estimate is over <b>{money(settings.approvalThreshold)}</b>, the run is written with <span className="mono">pending_approval</span> and
            the scheduler will not touch it.
          </p>
          <div className="notice" style={{ marginTop: 12 }}>
            <b>Why pre-flight?</b> Approving an invoice after the tokens burned is not approval, it is accounting. The gate is deliberately a queue,
            not a conversation with the model.
          </div>
          <Link href="/settings" className="btn btn-sm" style={{ marginTop: 12 }}>
            Change the threshold
          </Link>
        </Panel>
      </div>
    </div>
  );
}
