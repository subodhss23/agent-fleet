'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel, Kpi, SectionHead, Empty } from '@/components/ui/Primitives';
import { SearchInput } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { clockLabel, dateLabel } from '@/lib/format';

const CONTROLS = [
  { name: 'SOC 2 · CC6.1 logical access', note: 'Signed sessions, scoped APIs, no shared keys.', status: 'mapped' },
  { name: 'SOC 2 · CC7.2 anomaly monitoring', note: 'Budget, tool-error and health detectors.', status: 'mapped' },
  { name: 'GDPR · Art. 32 encryption', note: 'TLS in transit, encrypted volume at rest.', status: 'mapped' },
  { name: 'GDPR · DPA available', note: 'Template DPA in the sales pack.', status: 'review' },
  { name: 'ISO 27001 · A.12 operations', note: 'Runbooks, incident notes, change versions.', status: 'mapped' },
  { name: 'CCPA · deletion workflow', note: 'Delete request path defined; per-workspace purge.', status: 'review' },
  { name: 'HIPAA · BAA', note: 'Not offered on this plan. Do not put PHI in prompts.', status: 'na' }
];

const ACTION_TONE = (action) => {
  if (action.includes('kill') || action.includes('deny')) return 'rose';
  if (action.includes('approval') || action.includes('settings')) return 'amber';
  if (action.includes('create') || action.includes('grant') || action.includes('start')) return 'signal';
  return '';
};

export default function AuditClient({ rows: initialRows, chain: initialChain }) {
  const { settings, plan } = useFleet();
  const [rows, setRows] = useState(initialRows || []);
  const [chain, setChain] = useState(initialChain || { ok: false, checked: 0 });
  const [q, setQ] = useState('');
  const [checking, setChecking] = useState(false);
  const [showVerified, setShowVerified] = useState(false);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) => [r.actor, r.action, r.target, r.hash].join(' ').toLowerCase().includes(needle));
  }, [rows, q]);

  async function verify() {
    setChecking(true);
    try {
      const res = await fetch('/api/audit/verify', { cache: 'no-store' });
      const data = await res.json();
      if (data.ok) {
        setChain(data.chain);
        setShowVerified(true);
      }
    } finally {
      setChecking(false);
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), chain, rows }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agent-fleet_audit.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  const mapped = CONTROLS.filter((c) => c.status === 'mapped').length;
  const actions = new Set(rows.map((r) => r.action)).size;

  return (
    <div className="page">
      <PageHead
        eyebrow="Audit · hash-chained, tamper-evident"
        title={
          <>
            The paper <em>trail.</em>
          </>
        }
        lede="Every kill, approval, prompt version and settings change is appended with a SHA-256 chain. Verify the chain whenever you like — it is cheap and occasionally very interesting."
        actions={
          <>
            <button className="btn btn-ghost" onClick={exportJson}>
              <Icon name="download" size={14} /> Export JSON
            </button>
            <button className="btn btn-primary" onClick={verify} disabled={checking}>
              <Icon name="shield" size={13} /> {checking ? 'Recomputing…' : 'Verify chain'}
            </button>
          </>
        }
      />

      <div className="kpi-grid kpi-grid-4">
        <Kpi label="Entries" value={rows.length} delta={`${actions} distinct actions`} icon="audit" />
        <Kpi label="Chain" value={chain.ok ? 'INTACT' : 'CHECK'} delta={`${chain.checked} entries recomputed`} tone={chain.ok ? 'up' : 'down'} icon="shield" />
        <Kpi label="Controls mapped" value={`${mapped}/${CONTROLS.length}`} delta="self-assessment, not a certificate" icon="check" />
        <Kpi label="Retention" value={settings.retention || '90d'} delta={`residency ${settings.residency || 'us-east-1'}`} icon="clock" />
      </div>

      {showVerified && (
        <div className="verify-banner">
          <Icon name="check" size={16} />
          Chain intact — {chain.checked} entries recomputed from genesis, 0 anomalies. {chain.checked > 0 ? 'Nothing has been quietly edited.' : ''}
        </div>
      )}

      <div className="filter-bar" style={{ marginTop: 16 }}>
        <SearchInput value={q} onChange={setQ} placeholder="Search actor, action, target, hash…" />
        <span className="footnote" style={{ marginLeft: 'auto' }}>
          newest first · {filtered.length} shown
        </span>
      </div>

      <div className="audit-grid">
        <Panel flush title="Audit trail" icon="audit" meta="append-only">
          {filtered.length === 0 ? (
            <Empty icon="audit" title="No entries match" body="Try a broader search. Everything the system does is supposed to be here." />
          ) : (
            <div className="table-wrap" style={{ maxHeight: 620, overflowY: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Hash</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="num" style={{ fontSize: 10.5 }}>
                          {clockLabel(r.ts)}
                        </div>
                        <div className="footnote">{dateLabel(r.ts)}</div>
                      </td>
                      <td style={{ fontWeight: 500 }}>{r.actor}</td>
                      <td>
                        <span className={'tag ' + ACTION_TONE(r.action)}>{r.action}</span>
                      </td>
                      <td style={{ maxWidth: 230 }}>
                        <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.target}>
                          {r.target}
                        </span>
                      </td>
                      <td>
                        <span className="hash" title={r.hash}>
                          {r.hash.slice(0, 14)}…
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="pagination-note">
            Each row commits to the previous row’s hash. Change one character and verification breaks, loudly.
          </div>
        </Panel>

        <div className="stack" style={{ gap: 16 }}>
          <Panel title="Compliance posture" icon="check">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {CONTROLS.map((c) => (
                <div className="control-row" key={c.name} style={{ padding: '9px 0' }}>
                  <div>
                    <h4 style={{ fontSize: 11.5 }}>{c.name}</h4>
                    <p style={{ fontSize: 10.5 }}>{c.note}</p>
                  </div>
                  <span className={'badge ' + (c.status === 'mapped' ? 'mint' : c.status === 'review' ? 'amber' : '')} style={{ flexShrink: 0 }}>
                    {c.status === 'mapped' ? 'mapped' : c.status === 'review' ? 'review' : 'n/a'}
                  </span>
                </div>
              ))}
            </div>
            <div className="footnote" style={{ marginTop: 10 }}>
              Self-assessment mapping. If a vendor calls a checklist a SOC 2 report, walk away slowly.
            </div>
          </Panel>

          <Panel title="Data governance" icon="lock">
            <div className="est-row">
              <span className="k">Residency</span>
              <span className="v">{settings.residency || 'us-east-1'}</span>
            </div>
            <div className="est-row">
              <span className="k">Retention</span>
              <span className="v">{settings.retention || '90d'}</span>
            </div>
            <div className="est-row">
              <span className="k">PII / secret scrubber</span>
              <span className="v" style={{ color: settings.piiScrub ? 'var(--mint)' : 'var(--amber)' }}>
                {settings.piiScrub ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="est-row">
              <span className="k">Prompt snapshots</span>
              <span className="v">IMMUTABLE / RUN</span>
            </div>
            <div className="divider" style={{ margin: '10px 0' }} />
            <p style={{ fontSize: 11, color: 'var(--ink-3)', lineHeight: 1.55 }}>
              Retention applies to run telemetry. Audit entries are kept longer than runs on purpose — deleting the paper trail is the one thing you
              should not automate.
            </p>
            <Link href="/settings" className="btn btn-sm" style={{ marginTop: 10 }}>
              Adjust in settings
            </Link>
          </Panel>

          {plan !== 'pro' && (
            <div className="notice">
              <b>Recruit plan:</b> 7-day run retention, hash-chained audit for 30 days. <Link href="/settings" className="link">Go Pro</Link> for 90-day
              telemetry and exportable compliance packs.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
