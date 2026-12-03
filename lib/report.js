// Board report generator — plain markdown for copy/paste into the weekly note.

import { getAnalytics, getSettings, listAgents } from './store';
import { PROJECTS } from './constants';
import { money, compact, pct } from './format';

export function buildBoardReport() {
  const a = getAnalytics();
  const settings = getSettings();
  const agents = listAgents();
  const success = a.finished ? (a.success / a.finished) * 100 : 0;
  const top = Object.entries(a.byAgent)
    .sort((x, y) => y[1].cost - x[1].cost)
    .slice(0, 5);
  const budgetRows = PROJECTS.map((p) => {
    const spent = a.byProject[p.name]?.cost || 0;
    return { name: p.name, spent, budget: p.budget, variance: p.budget - spent };
  });
  const over = budgetRows.filter((b) => b.variance < 0);
  const lines = [];
  lines.push('# Agent Fleet — weekly operations report');
  lines.push('');
  lines.push('_Generated ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' · ' + settings.workspaceName + '_');
  lines.push('');
  lines.push('## The numbers');
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('| --- | --- |');
  lines.push('| Runs recorded | ' + a.totalRuns + ' |');
  lines.push('| Success rate (finished) | ' + success.toFixed(1) + '% |');
  lines.push('| Spend | ' + money(a.totalCost) + ' of ' + money(settings.spendCap) + ' cap |');
  lines.push('| Cost per successful run | ' + money(a.costPerSuccess) + ' |');
  lines.push('| Tokens in / out | ' + compact(a.tokensIn) + ' / ' + compact(a.tokensOut) + ' |');
  lines.push('| Avg duration | ' + Math.round(a.avgDuration) + 's |');
  lines.push('| Active agents | ' + agents.filter((x) => x.status === 'active').length + ' |');
  lines.push('');
  lines.push('## Where the money went');
  lines.push('');
  budgetRows.forEach((b) => {
    lines.push('- **' + b.name + '** — ' + money(b.spent) + ' of ' + money(b.budget) + ' (' + (b.variance >= 0 ? 'under' : 'over') + ' by ' + money(Math.abs(b.variance)) + ')');
  });
  lines.push('');
  lines.push('## Top agents by spend');
  lines.push('');
  if (!top.length) lines.push('- No runs recorded yet.');
  top.forEach(([id, agg], i) => {
    lines.push(i + 1 + '. **' + agg.name + '** — ' + money(agg.cost) + ' across ' + agg.runs + ' runs (' + agg.success + ' green)');
  });
  lines.push('');
  lines.push('## What needs a decision');
  lines.push('');
  if (over.length) over.forEach((b) => lines.push('- **Budget overrun:** ' + b.name + ' is ' + money(Math.abs(b.variance)) + ' over. Re-scope or top up.'));
  if (a.toolTotals && Object.keys(a.toolTotals).length) {
    const worst = Object.entries(a.toolTotals).sort((x, y) => y[1] - x[1])[0];
    lines.push('- **Tool reliability:** ' + worst[0] + ' logged ' + worst[1] + ' errors. Check policy and retry budget.');
  }
  lines.push('- **Guardrails:** approval threshold is ' + money(settings.approvalThreshold) + '; daily cap ' + money(settings.spendCap) + '.');
  lines.push('');
  lines.push('## Note for the board');
  lines.push('');
  lines.push(
    'Agents are infrastructure now. The number that matters is cost per successful outcome (' +
      money(a.costPerSuccess) +
      '), not cost per run. Everything above is measured to the outcome, including the failures.'
  );
  lines.push('');
  return lines.join('\n');
}

export function projectBudgets() {
  const a = getAnalytics();
  return PROJECTS.map((p) => {
    const agg = a.byProject[p.name] || { cost: 0, runs: 0, tokensIn: 0, tokensOut: 0, success: 0, failed: 0 };
    return {
      name: p.name,
      budget: p.budget,
      spent: agg.cost,
      runs: agg.runs,
      tokensIn: agg.tokensIn,
      tokensOut: agg.tokensOut,
      success: agg.success,
      failed: agg.failed,
      variance: p.budget - agg.cost,
      usedPct: p.budget ? (agg.cost / p.budget) * 100 : 0
    };
  }).sort((x, y) => y.spent - x.spent);
}
