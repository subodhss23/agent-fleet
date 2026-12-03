'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { PageHead, Panel, Kpi, SectionHead, Meter, Empty } from '@/components/ui/Primitives';
import { AreaChart, BarRows, Donut, Heatmap, Histogram } from '@/components/ui/charts';
import { Segmented } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { money, compact, mmss } from '@/lib/format';
import { MODEL_BY_ID, MODELS, TOOLS } from '@/lib/constants';

const MODEL_COLORS = ['signal', 'mint', 'blue', 'violet', 'amber'];

export default function AnalyticsClient({ analytics, runs, daily, agents, budgets, settings }) {
  const { kpis, series } = useFleet();
  const router = useRouter();
  const [windowKey, setWindowKey] = useState('7d');
  const a = analytics;

  const spendSeries = daily.map((d) => d.cost);
  const successSeries = daily.map((d) => (d.runs ? (d.success / d.runs) * 100 : 0));
  const totalTokens = Number(a.tokensIn || 0) + Number(a.tokensOut || 0);
  const errorTotal = Object.values(a.toolTotals || {}).reduce((s, n) => s + Number(n || 0), 0);

  const modelSegments = useMemo(() => {
    const entries = Object.entries(a.byModel || {}).sort((x, y) => y[1].runs - x[1].runs);
    return entries.map(([id, v], i) => ({
      label: MODEL_BY_ID[id]?.name || id,
      value: v.runs,
      color: MODEL_BY_ID[id]?.color || `var(--${MODEL_COLORS[i % MODEL_COLORS.length]})`,
      cost: v.cost
    }));
  }, [a.byModel]);

  const toolItems = useMemo(() => {
    const tools = new Set([...Object.keys(a.toolTotals || {}), ...TOOLS.map((t) => t.id)]);
    return [...tools]
      .map((tool) => ({ label: tool, value: a.toolTotals?.[tool] || 0, color: (a.toolTotals?.[tool] || 0) > 0 ? 'rose' : 'ink' }))
      .sort((x, y) => y.value - x.value)
      .slice(0, 8);
  }, [a.toolTotals]);

  const heatRows = useMemo(() => {
    return Object.entries(a.byTool || {})
      .map(([tool, agentsMap]) => {
        const totals = {};
        Object.entries(agentsMap).forEach(([agent, n]) => (totals[tool] = (totals[tool] || 0) + n));
        return { tool, agentsMap, total: totals[tool] };
      })
      .filter((r) => r.total > 0)
      .slice(0, 6);
  }, [a.byTool]);

  const heatRowsByAgent = useMemo(() => {
    const agentMap = {};
    Object.entries(a.byTool || {}).forEach(([tool, agentsMap]) => {
      Object.entries(agentsMap).forEach(([agent, n]) => {
        agentMap[agent] = agentMap[agent] || { label: agent.length > 15 ? agent.slice(0, 14) + '…' : agent, values: {} };
        agentMap[agent].values[tool] = (agentMap[agent].values[tool] || 0) + n;
      });
    });
    return Object.values(agentMap).slice(0, 7);
  }, [a.byTool]);

  const leaderboard = useMemo(() => {
    return Object.entries(a.byAgent || {})
      .map(([id, s]) => {
        const agent = agents.find((x) => x.id === id);
        return {
          id,
          name: s.name || agent?.name || id,
          color: agent?.color || 'var(--signal)',
          model: agent?.model,
          ...s,
          costPerSuccess: s.success ? s.cost / s.success : s.cost,
          rate: s.runs ? (s.success / s.runs) * 100 : 0
        };
      })
      .sort((x, y) => y.cost - x.cost);
  }, [a.byAgent, agents]);

  const worstAgent = leaderboard.slice().sort((x, y) => y.costPerSuccess - x.costPerSuccess)[0];
  const bestAgent = leaderboard.filter((x) => x.success > 0).sort((x, y) => x.costPerSuccess - y.costPerSuccess)[0];
  const topTool = toolItems[0];
  const overBudgets = budgets.filter((b) => b.variance < 0);
  const capPct = Math.min(100, (Number(kpis.spendToday || 0) / Math.max(0.01, settings.spendCap || 25)) * 100);
  const spendData = windowKey === 'live' ? series.spend : spendSeries;

  return (
    <div className="page">
      <PageHead
        eyebrow="Telemetry · last 7 days and live"
        title={
          <>
            The numbers, <em>not the vibes.</em>
          </>
        }
        lede="What ran, what it cost, what broke, and who is quietly burning your budget. Cost per success is the number that ends arguments."
        actions={
          <>
            <Segmented
              value={windowKey}
              onChange={setWindowKey}
              options={[
                { value: '7d', label: '7 days' },
                { value: 'live', label: 'Live window' }
              ]}
            />
            <Link href="/budgets" className="btn btn-ghost">
              <Icon name="budgets" size={14} /> Chargeback
            </Link>
          </>
        }
      />

      <div className="kpi-grid">
        <Kpi label="Runs recorded" value={a.totalRuns} delta={`${a.finished} finished · ${a.failed} red`} icon="runs" />
        <Kpi label="Success rate" value={(a.successRate || 0).toFixed(1) + '%'} delta="finished runs only" tone={a.successRate >= 90 ? 'up' : 'down'} icon="check" bar={a.successRate} />
        <Kpi label="Cost per success" value={money(a.costPerSuccess, 2)} delta={`${money(a.totalCost, 2)} total spend`} icon="dollar" />
        <Kpi label="Avg run" value={mmss(a.avgDuration)} delta={`${compact(totalTokens)} tokens in the window`} icon="clock" />
        <Kpi label="Tool failures" value={errorTotal} delta={topTool ? `worst: ${topTool.label} (${topTool.value})` : 'clean record'} tone={errorTotal ? 'down' : 'up'} icon="tool" />
      </div>

      <div className="analytics-top">
        <Panel title={windowKey === 'live' ? 'Live burn — this session' : 'Burn and spend by day'} icon="analytics" meta={`${money(a.totalCost, 2)} in window`}>
          <AreaChart data={spendData.length ? spendData : spendSeries} color="signal" height={168} label="Spend" />
          {windowKey === 'live' ? (
            <div className="axis-labels"><span>session start</span><span>now</span></div>
          ) : (
            <div className="axis-labels">
              {daily.map((d) => (
                <span key={d.key}>{d.label}</span>
              ))}
            </div>
          )}
          <div className="row-between" style={{ marginTop: 12 }}>
            <div className="chart-legend">
              <span>
                <i style={{ background: 'var(--signal)' }} /> spend per day
              </span>
            </div>
            <span className="footnote">TODAY {money(kpis.spendToday, 2)} · {Math.round(capPct)}% OF CAP</span>
          </div>
          <div className="progress-track" style={{ marginTop: 8 }}>
            <i style={{ width: capPct + '%', background: capPct > 80 ? 'var(--rose)' : 'var(--signal)' }} />
          </div>
        </Panel>

        <Panel title="Model mix" icon="cpu" meta="runs by engine">
          <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
            <Donut segments={modelSegments} label="runs" center={a.totalRuns} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
              {modelSegments.map((s) => (
                <div key={s.label} className="row-between" style={{ fontSize: 11.5 }}>
                  <span className="row" style={{ gap: 7 }}>
                    <i style={{ width: 7, height: 7, borderRadius: 2, background: s.color }} />
                    {s.label}
                  </span>
                  <span className="mono dim">
                    {s.value} · {money(s.cost, 2)}
                  </span>
                </div>
              ))}
              {!modelSegments.length && <span className="dim" style={{ fontSize: 12 }}>No runs yet.</span>}
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid-3 analytics-three" style={{ marginTop: 16 }}>
        <Panel title="Errors by tool" icon="tool" meta={`${errorTotal} failures`}>
          <BarRows items={toolItems} />
          <div className="footnote" style={{ marginTop: 12 }}>
            403s are the world saying no. Timeouts are usually your own retry loop.
          </div>
        </Panel>

        <Panel title="Duration spread" icon="clock" meta={`avg ${mmss(a.avgDuration)}`}>
          <Histogram values={a.durations} buckets={5} unit="s" />
        </Panel>

        <Panel title="Daily green rate" icon="check" meta="successes / runs">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
            {daily.map((d) => (
              <div key={d.key} className="row" style={{ gap: 10 }}>
                <span className="mono dim" style={{ width: 30, fontSize: 10 }}>
                  {d.label}
                </span>
                <div className="bar thick" style={{ flex: 1 }}>
                  <i style={{ width: (d.runs ? (d.success / d.runs) * 100 : 0) + '%', background: 'var(--mint)' }} />
                </div>
                <span className="mono" style={{ width: 52, textAlign: 'right', fontSize: 10.5 }}>
                  {d.success}/{d.runs}
                </span>
              </div>
            ))}
          </div>
          <div className="footnote" style={{ marginTop: 12 }}>
            A cheap failure is still a failure. Track the ratio, not the run count.
          </div>
        </Panel>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <Panel title="Error heatmap — agent × tool" icon="activity" meta="window totals">
          {heatRowsByAgent.length ? (
            <Heatmap rows={heatRowsByAgent} tools={heatRows.map((r) => r.tool)} />
          ) : (
            <Empty icon="shield" title="No tool errors" body="The fleet has not tripped a tool this window. Keep the policies tight anyway." />
          )}
        </Panel>

        <Panel title="Spend vs project budget" icon="budgets" meta={`${overBudgets.length} over`}>
          {budgets.map((b) => (
            <Meter
              key={b.name}
              label={b.name}
              value={b.spent}
              max={b.budget}
              color={b.spent > b.budget ? 'rose' : b.spent / Math.max(0.01, b.budget) > 0.8 ? 'amber' : 'signal'}
              display={money(b.spent, 2) + ' / ' + money(b.budget, 2)}
              title={`${b.name}: ${money(b.spent, 2)} of ${money(b.budget, 2)}`}
            />
          ))}
          <div className="callout" style={{ marginTop: 14, marginBottom: 0 }}>
            <div className="ct">Where to look</div>
            {worstAgent ? (
              <>
                <b>{worstAgent.name}</b> is your worst cost per success ({money(worstAgent.costPerSuccess, 2)}). {bestAgent ? <><b>{bestAgent.name}</b> does it for {money(bestAgent.costPerSuccess, 2)} — steal its model choice, not its prompt.</> : null}
              </>
            ) : (
              'Fly a few runs and this panel starts naming names.'
            )}
          </div>
        </Panel>
      </div>

      <div className="section-head">
        <h2>Agent leaderboard</h2>
        <span className="meta">by spend · cost per successful outcome</span>
      </div>
      <Panel flush>
        {leaderboard.length === 0 ? (
          <Empty icon="agents" title="No agent history yet" body="Send one up from the hangar." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>Model</th>
                  <th>Runs</th>
                  <th>Green</th>
                  <th>Spend</th>
                  <th>Cost / success</th>
                  <th>Share of spend</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row) => (
                  <tr key={row.id} className="clickable" onClick={() => router.push('/agents/' + row.id)}>
                    <td>
                      <div className="agent-cell">
                        <span className="avatar-dot" style={{ background: row.color, color: '#0c1208' }}>
                          {row.name.slice(0, 2).toUpperCase()}
                        </span>
                        <b className="nm">{row.name}</b>
                      </div>
                    </td>
                    <td className="mono dim" style={{ fontSize: 10.5 }}>
                      {row.model || '—'}
                    </td>
                    <td className="num">{row.runs}</td>
                    <td className="num" style={{ color: row.rate >= 80 ? 'var(--mint)' : 'var(--amber)' }}>
                      {Math.round(row.rate)}%
                    </td>
                    <td className="num">{money(row.cost, 2)}</td>
                    <td className="num" style={{ color: row.costPerSuccess > a.costPerSuccess * 1.4 ? 'var(--rose)' : 'var(--ink)' }}>
                      {money(row.costPerSuccess, 2)}
                    </td>
                    <td style={{ minWidth: 130 }}>
                      <div className="bar">
                        <i style={{ width: (a.totalCost ? (row.cost / a.totalCost) * 100 : 0) + '%', background: row.color }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="notice" style={{ marginTop: 14 }}>
        <b>Simulated telemetry.</b> Agent Fleet runs a deterministic-enough local engine so you can learn the loop without burning real tokens. The
        charts, budgets and recorder are the real product surface — plug provider adapters in later and the pipeline does not change.
      </div>
    </div>
  );
}
