// Fleet simulation engine.
// One writer, one clock, one snapshot. The engine owns live run state, persists to
// SQLite as it goes, and broadcasts snapshots over SSE. No model keys required.

import * as store from './store';
import { getDb } from './db';
import { appendAudit } from './audit';
import { MODEL_BY_ID } from './constants';

const g = globalThis;
const TICK_MS = 2000;
const MAX_CONCURRENCY = 8;
const FALLBACK_MODEL = { id: 'fallback', name: 'Model', in: 2, out: 8, ctx: 128000, tps: 100 };

const TASKS = {
  'qa-slinger': [
    'Coupon applies twice after removing an item from the cart. Reproduce, test, patch.',
    'Guest checkout 500s on Safari autofill. Find it, prove it, fix it.',
    'Wallet payment fails when the cart total is zero. Add coverage and a guard.'
  ],
  'investigation-lead': [
    'Dossier on Fleetbase: pricing, ICP, hiring signals, risks.',
    'Competitive teardown of the three biggest agent-observability vendors.',
    'Is the $24 pro tier defensible? Build the evidence pack.'
  ],
  'systems-architect': [
    'Reporting query is 8.2s. Find the plan, propose the index, ship the migration.',
    'Design the events partition strategy for 400M rows without breaking dashboards.',
    'The runs index is amplifying writes on ingest. Prove it and propose a fix.'
  ],
  'scrape-ops': [
    'Collect the allowlisted pricing pages and return the JSON manifest.',
    'Check whether competitor-a.com changed their enterprise tier this week.',
    'Verify robots.txt compliance for the new competitor list before crawling.'
  ],
  'threat-modeler': [
    'Threat-model the payment webhook branch. Rank findings, write the on-call note.',
    'Hunt for secret leaks in the newly added integration configs.',
    'Review the upload endpoint for path traversal and content-type abuse.'
  ],
  'data-alchemist': [
    'Build the Monday product digest. Flag data quality issues first.',
    'Find why week-2 retention dropped 4 points and say what would make you wrong.',
    'Summarise support themes for 14 days with one recommended action.'
  ],
  'interface-engineer': [
    'The settings page loses unsaved changes on tab switch. Reproduce and fix.',
    'Add an accessible command palette to the dashboard.',
    'The empty state for runs is a blank div. Give it a job.'
  ],
  'growth-strategist': ['Tear down the landing page and propose one experiment.', 'Find the biggest activation leak in onboarding.'],
  'copy-surgeon': ['Rewrite the pricing page copy without the corporate fog.', 'Tighten the onboarding email to one action.'],
  'support-triage': ['Triage today’s support queue and draft the top three replies.', 'Find the common cause across five refund tickets.'],
  'release-captain': ['Prepare the release note and rollback plan for Thursday.', 'Audit the deploy checklist for missing gates.'],
  'prompt-engineer': ['The research prompt regressed. Build the eval and propose v4.', 'Cut 30% of the tokens without losing output quality.']
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function rand(min, max) {
  return min + Math.random() * (max - min);
}
function iso() {
  return new Date().toISOString();
}
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function dayStartIso() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}
function money(n) {
  return '$' + Number(n || 0).toFixed(3);
}

function modelOf(run) {
  return MODEL_BY_ID[run.model] || FALLBACK_MODEL;
}

function toolErrorChance(toolId) {
  if (toolId === 'http_fetch') return 0.22;
  if (toolId === 'bash') return 0.14;
  if (toolId === 'playwright') return 0.16;
  if (toolId === 'sql_query') return 0.09;
  if (toolId === 'create_pr') return 0.12;
  return 0.03;
}

const TOOL_EVENT_LABEL = {
  read_file: 'read_file',
  write_file: 'write_file',
  bash: 'bash.exec',
  http_fetch: 'http_fetch',
  playwright: 'playwright.run',
  sql_query: 'sql_query.explain',
  vector_search: 'vector_search',
  create_pr: 'create_pr'
};

const ERROR_TEXT = {
  read_file: 'ENOENT: file moved while the run was reading',
  write_file: 'EACCES: sandbox refused write outside /app',
  bash: 'exit 127: command not found in sandbox',
  http_fetch: '403: waf_signal on target host',
  playwright: 'timeout waiting for [data-qa=confirm]',
  sql_query: 'statement timeout after 30000ms',
  vector_search: 'collection returned 0 chunks',
  create_pr: '422: branch protection rejected the draft'
};

function resultFor(run, agent, status) {
  const specialist = agent && agent.specialists && agent.specialists[0];
  const task = String(run.task || '').slice(0, 90);
  if (status !== 'success') {
    return [
      `**Run stopped: ${status}.**`,
      '',
      `Task: ${task}`,
      run.lastError ? `Last tool failure: ${run.lastError}` : 'The run hit a guardrail before producing a deliverable.',
      '',
      'State preserved in the flight recorder. The smallest next decision a human needs to make is in the log.'
    ].join('\n');
  }
  const common = `**Task:** ${task}\n`;
  switch (specialist) {
    case 'qa-slinger':
      return (
        common +
        [
          '**Reproduced.** Chromium 141, cart merge path. The discount code is re-applied when the cart re-renders after item removal.',
          '',
          '- Failing test: `tests/checkout/discount-merge.spec.ts` (red → green)',
          '- Root cause: coupon state is merged from stale cart snapshot',
          '- Patch: `app/cart/reducer.ts` (+14 −3)',
          '- Trace: `artifacts/trace-8c21.zip`',
          '',
          '**Evidence:** 3/3 checkout specs green, 41s. No selector depends on markup internals.'
        ].join('\n')
      );
    case 'investigation-lead':
      return (
        common +
        [
          '**Verdict:** Fleetbase is priced for teams, not individuals; the entry tier is a lead magnet with a hard ceiling.',
          '',
          '- Pricing page snapshot (today) — $0 / $29 / custom',
          '- Hiring: 4 SRE roles in 6 weeks → reliability push',
          '- Risk 1: no self-serve upgrade path above $29',
          '- Risk 2: observability is bundled, not priced',
          '',
          '**What would change this:** a public enterprise tier under $15k/yr, or usage-based pricing shipping this quarter.'
        ].join('\n')
      );
    case 'systems-architect':
      return (
        common +
        [
          '**Plan:** partition `events` monthly, keep the hot window in the default partition.',
          '',
          '```sql',
          'CREATE INDEX CONCURRENTLY idx_events_tenant_ts',
          '  ON events (tenant_id, created_at DESC);',
          '```',
          '',
          '- Est. read win: 820ms → 90ms on the weekly rollup',
          '- Write cost: +6% on ingest, acceptable at current volume',
          '- Rollback: drop index concurrently, no data change',
          '',
          '**Decision log:** monthly partitions over weekly — fewer boundaries, same pruning.'
        ].join('\n')
      );
    case 'scrape-ops':
      return (
        common +
        [
          '**Manifest (3/3 allowlisted, robots.txt respected):**',
          '',
          '```json',
          '[',
          '  {"url":"https://fleetbase.io/pricing","status":200,"tier_from":29},',
          '  {"url":"https://competitor-a.com/pricing","status":200,"tier_from":19},',
          '  {"url":"https://globex.com/plans","status":403,"action":"stopped"}',
          ']',
          '```',
          '',
          'One host refused with 403. I stopped there instead of rotating identities — that is the policy.'
        ].join('\n')
      );
    case 'threat-modeler':
      return (
        common +
        [
          '**Findings (ranked by reachability × impact):**',
          '',
          '1. **High** — webhook handler trusts `amount` from the client. Path: forged checkout → free order. Fix: read from Stripe session.',
          '2. **Medium** — integration config logs the API key on retry. Fix: scrub `authorization` before logging.',
          '3. **Low** — upload content-type is client-declared. Fix: sniff magic bytes.',
          '',
          '**On-call note:** no migration needed. Rollback is a single revert; the key in #2 should be rotated regardless.'
        ].join('\n')
      );
    case 'data-alchemist':
      return (
        common +
        [
          '**Digest:** activation 41% (−2.1 pts w/w), week-2 retention 28% (−4.0), support themes: billing (31%), auth (22%), import (14%).',
          '',
          '- Data quality caveat: 6% of signups have no cohort tag; excluded, so week-2 is a lower bound.',
          '- Recommended action: fix the import error copy this week.',
          '- **What would make this wrong:** if the cohort gap is non-random and import-heavy.',
          '',
          'One action, not five. The chart is in the run attachments.'
        ].join('\n')
      );
    default:
      return (
        common +
        [
          '**Done.** The deliverable is attached to this run and the key decisions are in the log.',
          '',
          '- Worked from the compiled prompt and the allowlisted tools only',
          '- Flagged one open question for the operator',
          '- Cost and token usage recorded for chargeback'
        ].join('\n')
      );
  }
}

export function getEngine() {
  if (g.__AF_ENGINE__) return g.__AF_ENGINE__;

  const state = {
    runs: new Map(),
    recent: [],
    activity: [],
    alerts: [],
    findings: [],
    decisions: [],
    series: { spend: [], throughput: [], tokensIn: [], tokensOut: [], durations: [] },
    subscribers: new Set(),
    tickN: 0,
    lastAmbientAt: 0,
    settings: {},
    started: 0,
    dailyBase: { cost: 0, runs: 0 },
    startedAt: Date.now()
  };

  const settings = store.getSettings();
  state.settings = settings;

  // --- hydrate ---------------------------------------------------------
  const activeRows = store.listActiveRuns();
  activeRows.forEach((run) => {
    const model = modelOf(run);
    state.runs.set(run.id, {
      ...run,
      speed: run.elapsed > 5 ? Math.round(run.tokensOut / run.elapsed) : Math.round(model.tps * 0.8),
      ctxPct: Math.min(100, (run.tokensIn / model.ctx) * 100),
      errorsThisTick: 0,
      lastTool: null,
      nextEventIn: 2,
      projected: null
    });
  });

  state.recent = store.listRuns({ limit: 80 });
  state.series.durations = state.recent
    .filter((r) => ['success', 'failed', 'killed', 'cancelled'].includes(r.status))
    .slice(0, 40)
    .map((r) => Math.round(r.elapsed))
    .reverse();

  const todaysRuns = state.recent
    .filter((r) => r.startedAt >= dayStartIso())
    .slice(0, 32)
    .reverse();
  const seedRuns = todaysRuns.length ? todaysRuns : state.recent.slice(0, 32).reverse();
  let cumulative = 0;
  seedRuns.forEach((r) => {
    cumulative += r.cost;
    state.series.spend.push(Number(cumulative.toFixed(4)));
    state.series.throughput.push(Math.round((r.tokensOut / Math.max(20, r.elapsed)) * 2.4) || 20);
    state.series.tokensIn.push(Math.round(r.tokensIn / 4));
    state.series.tokensOut.push(Math.round(r.tokensOut / 4));
  });
  if (!state.series.spend.length) state.series.spend = [0, 0];

  // activity from the newest run events that exist in seed
  state.recent.slice(0, 6).forEach((run, i) => {
    state.activity.push({
      ts: run.endedAt || run.startedAt,
      actor: i === 0 ? 'Fleet' : 'Operator',
      text:
        run.status === 'success'
          ? `${run.agentName} landed a ${run.mode === 'playground' ? 'wind-tunnel' : 'live'} run in ${Math.round(run.elapsed)}s`
          : `${run.agentName} ${run.status} — ${run.lastError || 'see flight recorder'}`
    });
  });
  state.alerts.push({ ts: iso(), level: 'warn', text: 'WAF Whisperer was stopped by robots.txt — 403 respected, no retries.' });

  // Seed the approval decision feed from the audit chain so the page is not born empty.
  try {
    state.decisions = store
      .listAudit(40)
      .filter((r) => r.action === 'approval.grant' || r.action === 'approval.deny')
      .slice(0, 5)
      .map((r) => ({
        ts: r.ts,
        who: r.actor,
        text: (r.action === 'approval.grant' ? 'approved <b>' : 'denied <b>') + r.target + '</b>'
      }));
  } catch (e) {
    state.decisions = [];
  }

  // We only ever display recent spend, so keep a base so the line starts where history ended.
  state.dailyBase.cost = state.recent.filter((r) => r.startedAt >= dayStartIso()).reduce((s, r) => s + r.cost, 0);

  function pushActivity(actor, text) {
    state.activity.unshift({ ts: iso(), actor, text });
    if (state.activity.length > 40) state.activity.pop();
  }
  function pushAlert(level, text) {
    state.alerts.unshift({ ts: iso(), level, text });
    if (state.alerts.length > 20) state.alerts.pop();
  }
  function audit(actor, action, target, meta) {
    try {
      appendAudit(getDb(), { actor, action, target, meta: meta || {} });
    } catch (e) {
      console.error('AF audit write failed', e.message);
    }
  }

  function recomputeCost(run) {
    const model = modelOf(run);
    run.cost = (run.tokensIn / 1e6) * model.in + (run.tokensOut / 1e6) * model.out;
  }

  function persist(run) {
    try {
      store.updateRun(run.id, {
        status: run.status,
        elapsed: Math.round(run.elapsed * 10) / 10,
        tokensIn: Math.round(run.tokensIn),
        tokensOut: Math.round(run.tokensOut),
        cost: Number(run.cost.toFixed(5)),
        health: Math.round(run.health),
        toolCalls: run.toolCalls,
        toolErrors: run.toolErrors,
        lastError: run.lastError || null,
        endedAt: run.endedAt || null,
        result: run.result || null
      });
    } catch (e) {
      console.error('AF persist failed', run.id, e.message);
    }
  }

  function moveToRecent(run) {
    const publicRun = { ...run };
    delete publicRun.errorsThisTick;
    delete publicRun.nextEventIn;
    state.recent = [publicRun, ...state.recent.filter((r) => r.id !== run.id)].slice(0, 80);
  }

  function findAgent(run) {
    return run.agentId ? store.getAgent(run.agentId) : null;
  }

  function emitToolEvent(run, agent) {
    const tools = (agent && agent.tools && agent.tools.length ? agent.tools : ['read_file']);
    const toolId = pick(tools);
    const model = modelOf(run);
    const failing = Math.random() < toolErrorChance(toolId);
    const dur = Math.round(rand(320, 5200));
    run.toolCalls += 1;
    run.lastTool = toolId;
    if (failing) {
      run.toolErrors = { ...(run.toolErrors || {}) };
      run.toolErrors[toolId] = (run.toolErrors[toolId] || 0) + 1;
      run.lastError = ERROR_TEXT[toolId] || `${toolId}: failed`;
      run.health = clamp(run.health - rand(4, 11), 20, 99);
      store.addRunEvent(run.id, {
        type: 'tool',
        label: TOOL_EVENT_LABEL[toolId] || toolId,
        detail: run.lastError,
        durationMs: dur,
        severity: 'error'
      });
      if (run.mode !== 'playground' && Math.random() < 0.35) {
        pushAlert('warn', `${run.agentName}: ${toolId} failed — ${run.lastError}`);
      }
    } else {
      run.health = clamp(run.health + rand(0, 1.5), 20, 99);
      store.addRunEvent(run.id, {
        type: 'tool',
        label: TOOL_EVENT_LABEL[toolId] || toolId,
        detail: `ok · ${(dur / 1000).toFixed(1)}s · ${Math.round(rand(2, 28))}k tokens`,
        durationMs: dur,
        severity: 'info'
      });
    }
  }

  function finish(run) {
    const healthy = run.health >= 60;
    const success = healthy && Math.random() > 0.06;
    const status = success ? 'success' : 'failed';
    const agent = findAgent(run);
    run.status = status;
    run.endedAt = iso();
    run.elapsed = Math.round(run.elapsed);
    run.result = resultFor(run, agent, status);
    persist(run);
    store.addRunEvent(run.id, {
      type: 'finish',
      label: success ? 'Succeeded' : 'Failed',
      detail: `${Math.round(run.tokensOut).toLocaleString()} tokens out · ${money(run.cost)} · health ${Math.round(run.health)}%`,
      severity: success ? 'info' : 'error'
    });
    audit('Fleet', 'run.finish', `${run.agentName} · ${status}`, { runId: run.id, cost: Number(run.cost.toFixed(4)) });
    state.series.durations.push(Math.round(run.elapsed));
    if (state.series.durations.length > 40) state.series.durations.shift();
    pushActivity('Fleet', `${run.agentName} ${success ? 'finished green' : 'failed'} in ${Math.round(run.elapsed)}s · ${money(run.cost)}`);
    if (!success) pushAlert('err', `${run.agentName} failed at ${Math.round(run.elapsed)}s — ${run.lastError || 'health below the floor'}`);
    state.runs.delete(run.id);
    moveToRecent(run);
    state.findings = state.findings.filter((f) => f.runId !== run.id);
  }

  function promote() {
    const running = [...state.runs.values()].filter((r) => r.status === 'running').length;
    let slots = Math.max(0, Number(state.settings.concurrency || 4) - running);
    if (slots <= 0) return;
    const today = store.getTodayStats();
    const cap = Number(state.settings.spendCap || 0);
    if (cap > 0 && today.cost >= cap) {
      if (!state.alerts.some((a) => a.text.includes('Daily cap reached'))) {
        pushAlert('err', `Daily cap reached (${money(today.cost)} of $${cap.toFixed(2)}). Queued runs are held until the cap is raised.`);
      }
      return;
    }
    const queued = [...state.runs.values()]
      .filter((r) => r.status === 'queued')
      .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());
    for (const run of queued) {
      if (slots <= 0) break;
      run.status = 'running';
      run.startedAt = iso();
      run.elapsed = 0;
      run.health = 97;
      const agent = findAgent(run);
      persist(run);
      store.addRunEvent(run.id, {
        type: 'run',
        label: 'Run started',
        detail: `${run.model} · v${run.version} · ${run.trigger} trigger${agent ? ' · ' + agent.name : ''}`,
        severity: 'info'
      });
      audit('Scheduler', 'run.start', `${run.agentName}`, { runId: run.id });
      pushActivity('Scheduler', `${run.agentName} launched on ${run.model}`);
      slots--;
    }
  }

  function scanFindings() {
    const live = [...state.runs.values()].filter((r) => r.status === 'running');
    live.forEach((run) => {
      if (state.findings.some((f) => f.runId === run.id)) return;
      const model = modelOf(run);
      const frac = clamp(run.elapsed / Math.max(30, run.est), 0.05, 1);
      const projected = run.cost / frac;
      const errTotal = Object.values(run.toolErrors || {}).reduce((s, n) => s + Number(n || 0), 0);
      const topTool = Object.entries(run.toolErrors || {}).sort((a, b) => b[1] - a[1])[0];
      let finding = null;
      if (frac > 0.25 && projected > Number(run.cost) * 2.2 && projected > 0.18) {
        finding = {
          severity: 'critical',
          title: `${run.agentName} is projecting ${money(projected)}`,
          body: `At ${Math.round(run.elapsed)}s of ${Math.round(run.est)}s the run has spent ${money(run.cost)}. Projected total ${money(projected)} against a ${money(projected - run.cost)} remaining budget. Kill or re-scope now.`,
          evidence: `${run.trigger} trigger · ${run.toolCalls} tool calls`,
          fix: { type: 'kill', label: 'Kill run' }
        };
      } else if ((run.toolErrors?.['http_fetch'] || 0) >= 2 || errTotal >= 3) {
        finding = {
          severity: 'warn',
          title: `${run.agentName}: tool errors clustering`,
          body: `${errTotal} tool failures on one run, mostly ${topTool ? topTool[0] : 'tools'}. Last error: ${run.lastError || 'unknown'}. Restart re-baselines the context and clears the bad branch.`,
          evidence: 'error budget burn',
          fix: { type: 'restart', label: 'Restart run' }
        };
      } else if (run.health < 72 && run.toolCalls > 4) {
        finding = {
          severity: 'warn',
          title: `${run.agentName} health at ${Math.round(run.health)}%`,
          body: `Tool errors are eating the run. The agent is still working, but the failure rate means the deliverable will need a human pass.`,
          evidence: `${run.toolCalls} calls · ${errTotal} failures`,
          fix: { type: 'restart', label: 'Restart run' }
        };
      } else if (run.tokensIn > model.ctx * 0.8) {
        finding = {
          severity: 'info',
          title: `${run.agentName} context at ${Math.round((run.tokensIn / model.ctx) * 100)}%`,
          body: `The window is nearly full. Output quality drops past the cliff; compact the state or split the task.`,
          evidence: `${Math.round(run.tokensIn).toLocaleString()} / ${model.ctx.toLocaleString()} tokens`,
          fix: { type: 'inspect', label: 'Inspect run' }
        };
      }
      if (finding) {
        state.findings.unshift({ id: 'f_' + Math.random().toString(36).slice(2, 8), runId: run.id, ...finding, ts: iso() });
        if (state.findings.length > 8) state.findings.pop();
      }
    });
    state.findings = state.findings.filter((f) => {
      const run = state.runs.get(f.runId);
      return run && run.status === 'running';
    });
  }

  function maybeAmbient() {
    if (state.settings.ambient === false) return;
    const now = Date.now();
    if (now - state.lastAmbientAt < 45000) return;
    const active = [...state.runs.values()].filter((r) => r.status === 'running').length;
    if (active >= 2) return;
    if (Math.random() > 0.5) return;
    const agents = store.listAgents().filter((a) => a.status === 'active');
    if (!agents.length) return;
    const agent = pick(agents);
    const spec = agent.specialists && agent.specialists[0];
    const pool = TASKS[spec] || ['Run the next item in the queue and report the outcome.'];
    const task = pick(pool);
    try {
      const created = store.createRun({ agent, task, mode: 'live', trigger: 'ambient' }, 'Fleet');
      if (created.run) {
        state.runs.set(created.run.id, {
          ...created.run,
          speed: 0,
          ctxPct: 0,
          errorsThisTick: 0,
          lastTool: null,
          nextEventIn: 2
        });
        state.lastAmbientAt = now;
        pushActivity('Fleet', `Ambient traffic: ${agent.name} picked up a queued task`);
      }
    } catch (e) {
      /* ignore ambient failures */
    }
  }

  function tick() {
    state.tickN++;
    const now = iso();

    // 1. advance live runs
    [...state.runs.values()].forEach((run) => {
      if (run.status !== 'running') return;
      const model = modelOf(run);
      const jitter = rand(0.55, 1.45);
      run.elapsed += TICK_MS / 1000;
      run.speed = Math.round(model.tps * jitter);
      run.tokensOut += (run.speed * TICK_MS) / 1000;
      run.tokensIn += ((run.speed * 0.55 + 12) * TICK_MS) / 1000;
      recomputeCost(run);
      run.ctxPct = Math.min(100, (run.tokensIn / model.ctx) * 100);
      run.nextEventIn -= 1;
      if (run.nextEventIn <= 0) {
        emitToolEvent(run, findAgent(run));
        run.nextEventIn = Math.round(rand(2, 5));
      }
      persist(run);
      if (run.elapsed >= run.est) finish(run);
    });

    // 2. promote queued work (respecting cap + concurrency)
    promote();
    maybeAmbient();
    if (state.tickN % 4 === 0) scanFindings();

    // 3. series
    const activeRuns = [...state.runs.values()].filter((r) => r.status === 'running');
    const liveSpend = activeRuns.reduce((s, r) => s + r.cost, 0);
    const completedSpend = state.recent
      .filter((r) => r.startedAt >= dayStartIso())
      .reduce((s, r) => s + r.cost, 0);
    const totalSpend = completedSpend + liveSpend;
    state.series.spend.push(Number(totalSpend.toFixed(4)));
    if (state.series.spend.length > 60) state.series.spend.shift();
    const avgSpeed = activeRuns.length
      ? activeRuns.reduce((s, r) => s + r.speed, 0) / activeRuns.length
      : 0;
    state.series.throughput.push(Math.round(avgSpeed));
    if (state.series.throughput.length > 60) state.series.throughput.shift();
    const deltaIn = activeRuns.reduce((s, r) => s + (r.speed * 0.55 * TICK_MS) / 1000, 0);
    state.series.tokensIn.push(Math.round(deltaIn));
    state.series.tokensOut.push(Math.round(activeRuns.reduce((s, r) => s + (r.speed * TICK_MS) / 1000, 0)));
    if (state.series.tokensIn.length > 60) {
      state.series.tokensIn.shift();
      state.series.tokensOut.shift();
    }

    broadcast();
  }

  function publicRun(run, detailed) {
    const model = modelOf(run);
    const base = {
      id: run.id,
      agentId: run.agentId,
      agentName: run.agentName,
      mode: run.mode,
      model: run.model,
      status: run.status,
      trigger: run.trigger,
      task: run.task,
      startedAt: run.startedAt,
      endedAt: run.endedAt,
      elapsed: Math.round(run.elapsed * 10) / 10,
      est: run.est,
      tokensIn: Math.round(run.tokensIn),
      tokensOut: Math.round(run.tokensOut),
      cost: Number(Number(run.cost).toFixed(5)),
      health: Math.round(run.health),
      toolCalls: run.toolCalls,
      toolErrors: run.toolErrors || {},
      lastError: run.lastError || null,
      project: run.project,
      version: run.version,
      progress: clamp((run.elapsed / Math.max(1, run.est)) * 100, 0, 100),
      speed: run.speed || (run.elapsed > 2 ? Math.round(run.tokensOut / run.elapsed) : 0),
      ctxPct: Math.min(100, (run.tokensIn / model.ctx) * 100)
    };
    if (detailed) {
      base.promptSnapshot = run.promptSnapshot;
      base.result = run.result;
    }
    return base;
  }

  function agentSummaries() {
    const agents = store.listAgents();
    const live = [...state.runs.values()];
    return agents.map((agent) => {
      const runs = state.recent.filter((r) => r.agentId === agent.id);
      const done = runs.filter((r) => ['success', 'failed', 'killed', 'cancelled'].includes(r.status));
      const success = runs.filter((r) => r.status === 'success').length;
      const active = live.filter((r) => r.agentId === agent.id && ['running', 'queued', 'paused'].includes(r.status));
      return {
        id: agent.id,
        name: agent.name,
        slug: agent.slug,
        description: agent.description,
        model: agent.model,
        color: agent.color,
        project: agent.project,
        tags: agent.tags,
        version: agent.version,
        status: agent.status,
        specialists: agent.specialists,
        skills: agent.skills,
        tools: agent.tools,
        guardrails: agent.guardrails,
        updatedAt: agent.updatedAt,
        activeRuns: active.length,
        runs: runs.length,
        successRate: done.length ? (success / done.length) * 100 : 0,
        cost: runs.reduce((s, r) => s + r.cost, 0),
        lastRunAt: runs[0] ? runs[0].startedAt : null
      };
    });
  }

  function snapshot() {
    const active = [...state.runs.values()];
    const live = active
      .filter((r) => ['running', 'queued', 'paused', 'pending_approval'].includes(r.status))
      .map((r) => publicRun(r, false));
    const recent = state.recent
      .filter((r) => !['running', 'queued', 'paused', 'pending_approval'].includes(r.status))
      .slice(0, 14)
      .map((r) => publicRun(r, false));
    const runsById = new Map();
    [...live, ...recent].forEach((r) => runsById.set(r.id, r));
    const runs = [...runsById.values()].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
    const today = store.getTodayStats();
    const running = active.filter((r) => r.status === 'running');
    const queued = active.filter((r) => r.status === 'queued');
    const pending = active.filter((r) => r.status === 'pending_approval');
    const finished = state.recent.filter((r) => ['success', 'failed', 'killed', 'cancelled'].includes(r.status));
    const success = finished.filter((r) => r.status === 'success').length;
    const toolCalls = active.reduce((s, r) => s + r.toolCalls, 0) + finished.reduce((s, r) => s + r.toolCalls, 0);
    const toolErrs =
      active.reduce((s, r) => s + Object.values(r.toolErrors || {}).reduce((x, n) => x + Number(n || 0), 0), 0) +
      finished.reduce((s, r) => s + Object.values(r.toolErrors || {}).reduce((x, n) => x + Number(n || 0), 0), 0);
    const healthAvg = running.length
      ? Math.round(running.reduce((s, r) => s + r.health, 0) / running.length)
      : Math.round(agentSummaries().reduce((s, a) => s + (a.successRate || 95), 0) / Math.max(1, agentSummaries().length));
    const avgDuration = finished.length ? finished.reduce((s, r) => s + r.elapsed, 0) / finished.length : 0;
    const spendToday = today.cost + running.reduce((s, r) => s + r.cost, 0);
    const agents = agentSummaries();
    return {
      t: 'snap',
      now: iso(),
      agents,
      runs,
      kpis: {
        running: running.length,
        queued: queued.length,
        pending: pending.length,
        health: healthAvg,
        spendToday,
        cap: Number(state.settings.spendCap || 25),
        successRate: finished.length ? (success / finished.length) * 100 : 0,
        avgDuration,
        errorRate: toolCalls ? (toolErrs / toolCalls) * 100 : 0,
        tokensIn: today.tokensIn + running.reduce((s, r) => s + r.tokensIn, 0),
        tokensOut: today.tokensOut + running.reduce((s, r) => s + r.tokensOut, 0),
        runsToday: today.runs,
        activeAgents: new Set(running.map((r) => r.agentId)).size
      },
      series: {
        spend: state.series.spend.slice(-48),
        throughput: state.series.throughput.slice(-48),
        tokensIn: state.series.tokensIn.slice(-48),
        tokensOut: state.series.tokensOut.slice(-48),
        durations: state.series.durations.slice(-40)
      },
      activity: state.activity.slice(0, 14),
      alerts: state.alerts.slice(0, 8),
      findings: state.findings.slice(0, 6),
      decisions: state.decisions.slice(0, 8),
      settings: {
        spendCap: Number(state.settings.spendCap || 25),
        concurrency: Number(state.settings.concurrency || 4),
        approvalThreshold: Number(state.settings.approvalThreshold || 0.35),
        ambient: state.settings.ambient !== false,
        retention: state.settings.retention,
        residency: state.settings.residency,
        piiScrub: state.settings.piiScrub,
        workspaceName: state.settings.workspaceName || 'Fleet Command'
      },
      live: true
    };
  }

  function broadcast() {
    const snap = snapshot();
    state.subscribers.forEach((fn) => {
      try {
        fn(snap);
      } catch (e) {
        /* subscriber gone */
      }
    });
  }

  // --- public API ------------------------------------------------------
  const api = {
    subscribe(fn) {
      state.subscribers.add(fn);
      return () => state.subscribers.delete(fn);
    },
    snapshot,
    getRun(id) {
      const live = state.runs.get(id);
      if (live) return publicRun(live, true);
      const stored = state.recent.find((r) => r.id === id) || store.getRun(id);
      return stored ? publicRun(stored, true) : null;
    },
    getRunEvents(id) {
      return store.listRunEvents(id);
    },
    startRun({ agentId, task, mode, trigger, actor, forceStatus, playground }) {
      const agent = store.getAgent(agentId);
      if (!agent) return { ok: false, error: 'AF-4044', message: 'Agent not found.' };
      const text = String(task || '').trim();
      if (!text) return { ok: false, error: 'AF-3004', message: 'A run needs a task. Give it one job.' };
      const created = store.createRun(
        {
          agent,
          task: text,
          mode: mode || 'live',
          trigger: trigger || 'manual',
          forceStatus: playground ? 'running' : forceStatus
        },
        actor || 'Demo Pilot'
      );
      const run = created.run;
      if (playground) {
        run.est = Math.max(28, Math.min(60, Math.round(created.estimate.inputTokens / 900)));
        run.status = 'running';
        store.updateRun(run.id, { est: run.est, status: 'running' });
        store.addRunEvent(run.id, { type: 'run', label: 'Tunnel run started', detail: 'Sandbox slot reserved — no approval gate, no concurrency queue.', severity: 'info' });
      }
      state.runs.set(run.id, {
        ...run,
        speed: 0,
        ctxPct: 0,
        errorsThisTick: 0,
        lastTool: null,
        nextEventIn: playground ? 1 : 2
      });
      if (run.status === 'pending_approval') {
        state.decisions.unshift({ ts: iso(), who: actor || 'Demo Pilot', text: `submitted ${agent.name} for approval (${money(created.estimate.cost)} est)` });
      } else {
        pushActivity(actor || 'Demo Pilot', `queued ${agent.name} · ${money(created.estimate.cost)} est`);
      }
      broadcast();
      return { ok: true, run: publicRun(state.runs.get(run.id), true), gated: run.status === 'pending_approval', estimate: created.estimate };
    },
    control(runId, action, actor) {
      const who = actor || 'Demo Pilot';
      const run = state.runs.get(runId);
      if (!run) {
        const stored = store.getRun(runId);
        if (!stored) return { ok: false, error: 'AF-4044', message: 'Run not found.' };
        if (action === 'rerun') {
          return api.startRun({ agentId: stored.agentId, task: stored.task, mode: stored.mode, trigger: 'rerun', actor: who });
        }
        return { ok: false, error: 'AF-4009', message: 'This run is already finished. Rerun it instead.' };
      }
      if (action === 'kill') {
        run.status = 'cancelled';
        run.endedAt = iso();
        run.health = Math.min(run.health, 60);
        run.result = resultFor(run, findAgent(run), 'cancelled');
        persist(run);
        store.addRunEvent(run.id, { type: 'guard', label: 'Killed by operator', detail: `${who} stopped the run at ${Math.round(run.elapsed)}s`, severity: 'warn' });
        audit(who, 'run.kill', run.agentName, { runId: run.id });
        state.runs.delete(run.id);
        moveToRecent(run);
        state.findings = state.findings.filter((f) => f.runId !== runId);
        pushActivity(who, `killed ${run.agentName} at ${Math.round(run.elapsed)}s — ${money(run.cost)} spent`);
        broadcast();
        return { ok: true, saved: Math.max(0, run.est - run.elapsed) };
      }
      if (action === 'pause') {
        if (run.status !== 'running') return { ok: false, error: 'AF-4009', message: 'Only a running agent can be paused.' };
        run.status = 'paused';
        persist(run);
        audit(who, 'run.pause', run.agentName, { runId: run.id });
        broadcast();
        return { ok: true };
      }
      if (action === 'resume') {
        if (run.status !== 'paused') return { ok: false, error: 'AF-4009', message: 'That run is not paused.' };
        run.status = 'running';
        persist(run);
        audit(who, 'run.resume', run.agentName, { runId: run.id });
        broadcast();
        return { ok: true };
      }
      if (action === 'rerun') {
        return api.startRun({ agentId: run.agentId, task: run.task, mode: run.mode, trigger: 'rerun', actor: who });
      }
      return { ok: false, error: 'AF-4009', message: 'Unknown action.' };
    },
    approve(runId, approve, actor) {
      const who = actor || 'Demo Pilot';
      const run = state.runs.get(runId) || store.getRun(runId);
      if (!run || run.status !== 'pending_approval') {
        return { ok: false, error: 'AF-4044', message: 'No pending approval with that id.' };
      }
      const ts = iso();
      if (approve) {
        run.status = 'queued';
        store.updateRun(run.id, { status: 'queued' });
        store.addRunEvent(run.id, { type: 'guard', label: 'Approved', detail: `${who} approved the estimated ${money(run.cost)} run.`, severity: 'info' });
        audit(who, 'approval.grant', run.agentName, { runId: run.id });
        state.decisions.unshift({ ts, who, text: `approved <b>${run.agentName}</b> for ${money(run.cost)}` });
        pushActivity(who, `approved ${run.agentName} — queued`);
        if (state.runs.has(run.id)) {
          state.runs.set(run.id, { ...state.runs.get(run.id), status: 'queued' });
        } else {
          state.runs.set(run.id, { ...run, response: undefined, nextEventIn: 2 });
        }
      } else {
        run.status = 'cancelled';
        run.endedAt = ts;
        store.updateRun(run.id, { status: 'cancelled', endedAt: ts });
        store.addRunEvent(run.id, { type: 'guard', label: 'Denied', detail: `${who} denied the run. Nothing executed.`, severity: 'warn' });
        audit(who, 'approval.deny', run.agentName, { runId: run.id });
        state.decisions.unshift({ ts, who, text: `denied <b>${run.agentName}</b> — no tokens spent` });
        pushActivity(who, `denied ${run.agentName}`);
        state.runs.delete(run.id);
        moveToRecent({ ...run, status: 'cancelled', endedAt: ts, result: 'Denied at the approval gate. No tokens spent.' });
      }
      broadcast();
      return { ok: true };
    },
    findings(action, id, actor) {
      const who = actor || 'Copilot';
      const finding = state.findings.find((f) => f.id === id);
      if (!finding) return { ok: false, error: 'AF-4044', message: 'Finding already resolved.' };
      if (action === 'fix') {
        const run = state.runs.get(finding.runId);
        if (finding.fix.type === 'kill' && run) {
          api.control(run.id, 'kill', who);
        } else if (finding.fix.type === 'restart' && run) {
          run.health = 97;
          run.toolErrors = {};
          run.lastError = null;
          persist(run);
          store.addRunEvent(run.id, { type: 'guard', label: 'Restarted by Copilot', detail: 'Context re-baselined, error budget reset.', severity: 'info' });
          audit(who, 'run.restart', run.agentName, { runId: run.id });
        }
      }
      state.findings = state.findings.filter((f) => f.id !== id);
      pushAlert('warn', `Copilot resolved: ${finding.title}`);
      broadcast();
      return { ok: true };
    },
    injectFault(runId) {
      const target = runId ? state.runs.get(runId) : pick([...state.runs.values()].filter((r) => r.status === 'running'));
      if (!target) return { ok: false, error: 'AF-4009', message: 'No running agent to poke.' };
      const agent = findAgent(target);
      const tools = agent && agent.tools.length ? agent.tools : ['bash'];
      const tool = pick(tools);
      target.toolErrors = { ...target.toolErrors, [tool]: (target.toolErrors?.[tool] || 0) + 1 };
      target.lastError = `${tool}: injected ${pick(['timeout after 30s', '403 waf_signal', 'ECONNRESET'])}`;
      target.health = clamp(target.health - 8, 20, 99);
      store.addRunEvent(target.id, { type: 'tool', label: TOOL_EVENT_LABEL[tool] || tool, detail: target.lastError + ' (injected)', durationMs: 30000, severity: 'error' });
      pushAlert('err', `Injected fault on ${target.agentName} — ${tool}`);
      persist(target);
      broadcast();
      return { ok: true, agent: target.agentName, tool };
    },
    killAll(actor) {
      const who = actor || 'Demo Pilot';
      const running = [...state.runs.values()].filter((r) => r.status === 'running');
      running.forEach((run) => api.control(run.id, 'kill', who));
      return { ok: true, count: running.length };
    },
    updateSettings(patch, actor) {
      const clean = {};
      if (patch.spendCap !== undefined) clean.spendCap = clamp(Number(patch.spendCap), 0.5, 5000);
      if (patch.concurrency !== undefined) clean.concurrency = clamp(parseInt(patch.concurrency, 10), 1, MAX_CONCURRENCY);
      if (patch.approvalThreshold !== undefined) clean.approvalThreshold = clamp(Number(patch.approvalThreshold), 0, 1000);
      if (patch.retention !== undefined) clean.retention = String(patch.retention);
      if (patch.residency !== undefined) clean.residency = String(patch.residency);
      if (patch.piiScrub !== undefined) clean.piiScrub = Boolean(patch.piiScrub);
      if (patch.ambient !== undefined) clean.ambient = Boolean(patch.ambient);
      if (patch.workspaceName !== undefined) clean.workspaceName = String(patch.workspaceName).slice(0, 48);
      const next = store.updateSettings(clean, actor || 'Demo Pilot');
      state.settings = next;
      broadcast();
      return { ok: true, settings: next };
    },
    refreshSettings() {
      state.settings = store.getSettings();
      return state.settings;
    },
    stats() {
      return {
        ticks: state.tickN,
        uptimeMs: Date.now() - state.startedAt,
        subscribers: state.subscribers.size,
        liveRuns: state.runs.size,
        findings: state.findings.length
      };
    }
  };

  setInterval(tick, TICK_MS);
  g.__AF_ENGINE__ = api;
  return api;
}
