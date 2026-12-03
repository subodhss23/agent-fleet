import BudgetsClient from '@/components/ops/Budgets.client';
import { getAnalytics, getSettings, listAgents } from '@/lib/store';
import { buildBoardReport, projectBudgets } from '@/lib/report';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Budgets & chargeback — Agent Fleet' };

export default function BudgetsPage() {
  const budgets = projectBudgets();
  const a = getAnalytics();
  const agents = listAgents();
  const settings = getSettings();
  const view = {
    totalRuns: a.totalRuns,
    finished: a.finished,
    success: a.success,
    totalCost: a.totalCost,
    costPerSuccess: a.costPerSuccess,
    tokensIn: a.tokensIn,
    tokensOut: a.tokensOut,
    byAgent: a.byAgent
  };
  return (
    <BudgetsClient
      budgets={budgets}
      analytics={view}
      agents={agents}
      settings={settings}
      initialReport={buildBoardReport()}
    />
  );
}
