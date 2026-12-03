'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel, Kpi, SectionHead, Meter, Empty } from '@/components/ui/Primitives';
import { Modal, CopyButton } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { money, compact, pct } from '@/lib/format';

export default function BudgetsClient({ budgets, analytics, agents, settings, initialReport }) {
  const { pushToast, openPro, plan } = useFleet();
  const [reportOpen, setReportOpen] = useState(false);
  const [report, setReport] = useState(initialReport);

  const totalSpend = budgets.reduce((s, b) => s + b.spent, 0);
  const totalBudget = budgets.reduce((s, b) => s + b.budget, 0);
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const windowDays = 7;
  const forecast = (totalSpend / windowDays) * daysInMonth;
  const over = budgets.filter((b) => b.variance < 0);

  const topAgents = useMemo(() => {
    return Object.entries(analytics.byAgent || {})
      .map(([id, v]) => ({ id, ...v, color: agents.find((a) => a.id === id)?.color || 'var(--signal)' }))
      .sort((x, y) => y.cost - x.cost)
      .slice(0, 6);
  }, [analytics.byAgent, agents]);

  function exportCsv() {
    const head = 'project,budget_usd,spend_usd,variance_usd,runs,tokens_in,tokens_out,success,failed';
    const rows = budgets.map((b) =>
      [b.name, b.budget.toFixed(2), b.spent.toFixed(4), b.variance.toFixed(4), b.runs, b.tokensIn, b.tokensOut, b.success, b.failed].join(',')
    );
    const blob = new Blob([head + '\n' + rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agent-fleet_invoice.csv';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Invoice CSV exported — finance can stop DMing you.', 'ok');
  }

  async function openReport() {
    setReportOpen(true);
    try {
      const res = await fetch('/api/report', { cache: 'no-store' });
      const data = await res.json();
      if (data.ok) setReport(data.markdown);
    } catch (e) {
      /* keep initial */
    }
  }

  return (
    <div className="page">
      <PageHead
        eyebrow="Chargeback · every token has an owner"
        title={
          <>
            The bill, <em>itemised.</em>
          </>
        }
        lede="Agents are infrastructure. Project budgets, invoice-ready exports and a forecast finance can read. Cost per successful outcome is the metric that survives the meeting."
        actions={
          <>
            <button className="btn btn-ghost" onClick={exportCsv}>
              <Icon name="download" size={14} /> Invoice CSV
            </button>
            <button className="btn btn-primary" onClick={openReport}>
              <Icon name="audit" size={13} /> Board report
            </button>
          </>
        }
      />

      <div className="kpi-grid kpi-grid-4">
        <Kpi label="Spend in window" value={money(totalSpend, 2)} delta={`of ${money(totalBudget, 2)} allocated`} icon="dollar" bar={(totalSpend / Math.max(0.01, totalBudget)) * 100} />
        <Kpi label="Budget remaining" value={money(Math.max(0, totalBudget - totalSpend), 2)} delta={over.length ? `${over.length} project${over.length === 1 ? '' : 's'} over` : 'all projects inside budget'} tone={over.length ? 'down' : 'up'} icon="budgets" />
        <Kpi label="Forecast EOM" value={money(forecast, 0)} delta={`7-day run rate × ${daysInMonth} days`} icon="analytics" />
        <Kpi label="Cost / success" value={money(analytics.costPerSuccess, 2)} delta={`${analytics.totalRuns} runs · ${analytics.success} green`} icon="check" />
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <Panel title="Spend vs budget" icon="budgets" meta="window">
          {budgets.map((b) => (
            <Meter
              key={b.name}
              label={b.name}
              value={b.spent}
              max={b.budget}
              color={b.spent > b.budget ? 'rose' : b.spent / Math.max(0.01, b.budget) > 0.8 ? 'amber' : 'signal'}
              display={money(b.spent, 2)}
              title={`${b.name}: ${money(b.spent, 2)} of ${money(b.budget, 2)}`}
            />
          ))}
          <div className="footnote" style={{ marginTop: 12 }}>
            Bars are soft project budgets. The hard stop is the workspace cap ({money(settings.spendCap)}) enforced by the engine.
          </div>
        </Panel>

        <Panel title="Top agents by spend" icon="agents" meta="window">
          {topAgents.length === 0 && <Empty icon="agents" title="No spend yet" body="Fly something and the chargeback gets real." />}
          {topAgents.map((a) => (
            <div key={a.id} className="meter-row">
              <Link href={'/agents/' + a.id} className="mlabel" style={{ color: 'var(--ink-2)' }}>
                {a.name}
              </Link>
              <div className="mtrack">
                <i style={{ width: Math.max(2, (a.cost / Math.max(0.001, topAgents[0].cost)) * 100) + '%', background: a.color }} />
              </div>
              <span className="mval">{money(a.cost, 2)}</span>
            </div>
          ))}
          <div className="callout" style={{ marginBottom: 0, marginTop: 14 }}>
            <div className="ct">Chargeback rule</div>
            Spend follows the run’s project, not the agent’s home. Move a run’s project by editing the agent — the history stays where it happened.
          </div>
        </Panel>
      </div>

      <div className="section-head">
        <h2>Invoice detail</h2>
        <span className="meta">window totals · attributable to project</span>
      </div>
      <Panel flush>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Runs</th>
                <th>Tokens in</th>
                <th>Tokens out</th>
                <th>Spend</th>
                <th>Budget</th>
                <th>Variance</th>
                <th>Green</th>
              </tr>
            </thead>
            <tbody>
              {budgets.map((b) => (
                <tr key={b.name}>
                  <td>
                    <b style={{ fontSize: 12.5 }}>{b.name}</b>
                  </td>
                  <td className="num">{b.runs}</td>
                  <td className="num">{compact(b.tokensIn)}</td>
                  <td className="num">{compact(b.tokensOut)}</td>
                  <td className="num">{money(b.spent, 3)}</td>
                  <td className="num">{money(b.budget, 2)}</td>
                  <td className="num" style={{ color: b.variance >= 0 ? 'var(--mint)' : 'var(--rose)' }}>
                    {b.variance >= 0 ? '+' : '−'}
                    {money(Math.abs(b.variance), 2)}
                  </td>
                  <td className="num">{b.runs ? Math.round((b.success / b.runs) * 100) : 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pagination-note">
          {analytics.totalRuns} runs · {compact(analytics.tokensIn)} tokens in · {compact(analytics.tokensOut)} tokens out · generated{' '}
          {new Date().toLocaleDateString()}
        </div>
      </Panel>

      <div className="notice" style={{ marginTop: 14 }}>
        <b>Chargeback, not shame.</b> The point is not to make people afraid to run agents. It is to make the cost visible enough that the cheap
        model conversation happens before the invoice, not after.
        {plan !== 'pro' && (
          <>
            {' '}
            <button className="link" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => openPro('Project budgets and board reports are part of Fleet Pro.')}>
              Pro unlocks longer retention and scheduled board reports.
            </button>
          </>
        )}
      </div>

      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Board report"
        sub="Markdown, ready for the weekly note. Copy it or download it."
        wide
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setReportOpen(false)}>
              Close
            </button>
            <CopyButton text={report} label="Copy markdown" className="btn btn-primary" />
          </>
        }
      >
        <div className="code-block">
          <div className="cb-head">
            <span>agent-fleet · weekly operations</span>
            <span>{report.split('\n').length} lines</span>
          </div>
          <pre style={{ maxHeight: '52vh' }}>{report}</pre>
        </div>
      </Modal>
    </div>
  );
}
