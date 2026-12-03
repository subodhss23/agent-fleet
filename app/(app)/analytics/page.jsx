import AnalyticsClient from '@/components/analytics/Analytics.client';
import { getAnalytics, getSettings, listAgents } from '@/lib/store';
import { projectBudgets } from '@/lib/report';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Telemetry — Agent Fleet' };

function dailyFromRuns(runs, days = 7) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    const inDay = runs.filter((r) => {
      const t = new Date(r.startedAt).getTime();
      return t >= d.getTime() && t < next.getTime();
    });
    out.push({
      key: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      runs: inDay.length,
      cost: inDay.reduce((s, r) => s + r.cost, 0),
      success: inDay.filter((r) => r.status === 'success').length,
      failed: inDay.filter((r) => r.status === 'failed').length,
      tokens: inDay.reduce((s, r) => s + r.tokensIn + r.tokensOut, 0)
    });
  }
  return out;
}

export default function AnalyticsPage() {
  const analytics = getAnalytics();
  const agents = listAgents();
  const budgets = projectBudgets();
  const settings = getSettings();
  const runs = analytics.runs.slice(0, 300).map(({ promptSnapshot, result, ...rest }) => rest);
  const daily = dailyFromRuns(analytics.runs);
  const view = {
    totalRuns: analytics.totalRuns,
    finished: analytics.finished,
    success: analytics.success,
    failed: analytics.failed,
    successRate: analytics.successRate,
    totalCost: analytics.totalCost,
    costPerSuccess: analytics.costPerSuccess,
    avgDuration: analytics.avgDuration,
    durations: analytics.durations,
    tokensIn: analytics.tokensIn,
    tokensOut: analytics.tokensOut,
    toolTotals: analytics.toolTotals,
    byAgent: analytics.byAgent,
    byModel: analytics.byModel,
    byProject: analytics.byProject,
    byTool: analytics.byTool
  };
  return <AnalyticsClient analytics={view} runs={runs} daily={daily} agents={agents} budgets={budgets} settings={settings} />;
}
