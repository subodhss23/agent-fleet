// SQLite persistence for dev / single-node deployments.
// The schema is deliberately portable (TEXT/INTEGER, ISO timestamps, JSON text)
// so the same shape maps to Postgres with jsonb + timestamptz (see scripts/schema.postgres.sql).

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { MODEL_BY_ID } from './constants';
import { appendAudit } from './audit';

const DB_FILE = process.env.AF_DB_FILE || path.join(process.cwd(), 'data', 'agentfleet.db');
let _db = null;

export function getDb() {
  if (_db) return _db;
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  _db = new DatabaseSync(DB_FILE);
  _db.exec('PRAGMA journal_mode = WAL;');
  _db.exec('PRAGMA synchronous = NORMAL;');
  _db.exec('PRAGMA foreign_keys = ON;');
  initSchema(_db);
  seed(_db);
  return _db;
}

function initSchema(db) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS users(
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    avatar TEXT,
    plan TEXT NOT NULL DEFAULT 'free',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS agents(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    model TEXT NOT NULL,
    core_prompt TEXT NOT NULL DEFAULT '',
    specialists TEXT NOT NULL DEFAULT '[]',
    skills TEXT NOT NULL DEFAULT '[]',
    tools TEXT NOT NULL DEFAULT '[]',
    guardrails TEXT NOT NULL DEFAULT '{}',
    project TEXT NOT NULL DEFAULT 'New Business',
    tags TEXT NOT NULL DEFAULT '[]',
    color TEXT NOT NULL DEFAULT '#b8e986',
    status TEXT NOT NULL DEFAULT 'active',
    version INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL DEFAULT 'you',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS agent_versions(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    agent_id TEXT NOT NULL,
    version INTEGER NOT NULL,
    core_prompt TEXT NOT NULL,
    config TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT 'you',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS runs(
    id TEXT PRIMARY KEY,
    agent_id TEXT,
    agent_name TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'live',
    model TEXT NOT NULL,
    status TEXT NOT NULL,
    trigger TEXT NOT NULL DEFAULT 'manual',
    task TEXT NOT NULL DEFAULT '',
    prompt_snapshot TEXT NOT NULL DEFAULT '',
    started_at TEXT NOT NULL,
    ended_at TEXT,
    elapsed REAL NOT NULL DEFAULT 0,
    est REAL NOT NULL DEFAULT 300,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    cost REAL NOT NULL DEFAULT 0,
    health INTEGER NOT NULL DEFAULT 97,
    tool_calls INTEGER NOT NULL DEFAULT 0,
    tool_errors TEXT NOT NULL DEFAULT '{}',
    last_error TEXT,
    project TEXT NOT NULL DEFAULT 'Unassigned',
    version INTEGER NOT NULL DEFAULT 1,
    result TEXT
  );
  CREATE TABLE IF NOT EXISTS run_events(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id TEXT NOT NULL,
    ts TEXT NOT NULL,
    type TEXT NOT NULL,
    label TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    duration_ms INTEGER,
    severity TEXT NOT NULL DEFAULT 'info'
  );
  CREATE TABLE IF NOT EXISTS lesson_progress(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    lesson_slug TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'started',
    score INTEGER NOT NULL DEFAULT 0,
    minutes INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, lesson_slug)
  );
  CREATE TABLE IF NOT EXISTS audit(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL,
    meta TEXT NOT NULL DEFAULT '{}',
    hash TEXT NOT NULL,
    prev_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS settings(
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS schedules(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    agent_id TEXT,
    cadence TEXT NOT NULL,
    next_run TEXT,
    last_status TEXT NOT NULL DEFAULT 'success',
    paused INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_runs_started ON runs(started_at DESC);
  CREATE INDEX IF NOT EXISTS idx_runs_agent ON runs(agent_id);
  CREATE INDEX IF NOT EXISTS idx_run_events_run ON run_events(run_id, id);
  CREATE INDEX IF NOT EXISTS idx_versions_agent ON agent_versions(agent_id, version DESC);
  `);
}

function iso(d) {
  return new Date(d).toISOString();
}
function nowIso() {
  return new Date().toISOString();
}
function ago(minutes) {
  return new Date(Date.now() - minutes * 60000).toISOString();
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEMO_USER = {
  id: 'u_demo',
  email: 'demo@agentfleet.dev',
  name: 'Demo Pilot',
  avatar: 'DP',
  plan: 'free'
};

const AGENT_SEEDS = [
  {
    id: 'ag_checkout',
    name: 'Checkout Tester',
    slug: 'checkout-tester',
    description: 'Reproduces checkout bugs in a real browser, then writes the failing test before the patch.',
    model: 'gpt-4o',
    specialists: ['qa-slinger'],
    skills: ['playwright-testing', 'python-expert'],
    tools: ['playwright', 'read_file', 'bash'],
    project: 'Acme Checkout',
    tags: ['e2e', 'checkout'],
    color: '#b8e986',
    guardrails: { budget: 0.4, maxTokens: 8000, approvalOver: 0.35, timeoutMin: 30, humanInLoop: true, allowedDomains: ['acme.test'], outputFormat: 'report', allowWrite: true },
    corePrompt:
      'Reproduce the reported checkout issue in a real browser first. Capture a trace. Write the smallest failing test that exposes the bug, fix the cause, and prove the fix with a passing run. Never paper over a flake with a sleep. Flag any selector that depends on markup internals.',
    ageMinutes: 60 * 24 * 9
  },
  {
    id: 'ag_pricing',
    name: 'Pricing Researcher',
    slug: 'pricing-researcher',
    description: 'Builds cited competitive dossiers with confidence tags and a decision-ready verdict.',
    model: 'claude-sonnet-4',
    specialists: ['investigation-lead'],
    skills: ['deep-research', 'technical-writing'],
    tools: ['http_fetch', 'read_file', 'vector_search'],
    project: 'Internal R&D',
    tags: ['research', 'pricing'],
    color: '#e8a87c',
    guardrails: { budget: 0.7, maxTokens: 6000, approvalOver: 0.35, timeoutMin: 45, humanInLoop: true, allowedDomains: ['stripe.com', 'fleetbase.io', 'docs.github.com'], outputFormat: 'report', allowWrite: false },
    corePrompt:
      'Produce a dossier on the target company: product, pricing tiers, traction signals, hiring, and the three risks a buyer should price in. Every claim carries a link and a date. End with a one-paragraph verdict and the specific evidence that would change it.',
    ageMinutes: 60 * 24 * 12
  },
  {
    id: 'ag_schema',
    name: 'Schema Surgeon',
    slug: 'schema-surgeon',
    description: 'Reads query plans, proposes indexes with evidence, ships reversible migrations.',
    model: 'deepseek-v3',
    specialists: ['systems-architect'],
    skills: ['sql-analyst', 'typescript-strict'],
    tools: ['sql_query', 'read_file', 'write_file'],
    project: 'Platform',
    tags: ['sql', 'performance'],
    color: '#7aa7ff',
    guardrails: { budget: 0.5, maxTokens: 7000, approvalOver: 0.35, timeoutMin: 40, humanInLoop: true, allowedDomains: [], outputFormat: 'patch', allowWrite: true },
    corePrompt:
      'Find the slowest queries in the reporting path. For each, show the plan, propose the smallest index or rewrite, and estimate write amplification. Ship one migration with a down migration and a rollback note. Never add an index without the query it serves.',
    ageMinutes: 60 * 24 * 7
  },
  {
    id: 'ag_scrape',
    name: 'WAF Whisperer',
    slug: 'waf-whisperer',
    description: 'Collects public pricing data politely, with a manifest of every URL and its status.',
    model: 'gemini-2.0-flash',
    specialists: ['scrape-ops'],
    skills: ['stealth-scraping', 'python-expert'],
    tools: ['http_fetch', 'bash'],
    project: 'Globex Growth',
    tags: ['scraping', 'pricing'],
    color: '#f0cf6c',
    guardrails: { budget: 0.2, maxTokens: 3000, approvalOver: 0.2, timeoutMin: 20, humanInLoop: true, allowedDomains: ['globex.com', 'competitor-a.com'], outputFormat: 'json', allowWrite: false },
    corePrompt:
      'Collect the public pricing pages on the allowlist. Identify yourself, honour robots.txt, and pace requests. Back off on 403/429 and stop when a site says no. Output a JSON manifest of URL, status, retrieval time and the extracted price block.',
    ageMinutes: 60 * 24 * 5
  },
  {
    id: 'ag_nightwatch',
    name: 'Nightwatch',
    slug: 'nightwatch',
    description: 'Threat-models branches, hunts secret leaks, writes the on-call note.',
    model: 'claude-sonnet-4',
    specialists: ['threat-modeler'],
    skills: ['red-team', 'incident-triage'],
    tools: ['read_file', 'bash'],
    project: 'Platform',
    tags: ['security', 'release'],
    color: '#b49cff',
    guardrails: { budget: 0.45, maxTokens: 5000, approvalOver: 0.4, timeoutMin: 35, humanInLoop: true, allowedDomains: [], outputFormat: 'report', allowWrite: false },
    corePrompt:
      'Threat-model the changes on this branch. Look for new trust boundaries, unsafe deserialization, secret exposure and injection paths. Rank by reachability × impact, show the exploit path in one line, then write the on-call note: what changed, what could break, how to roll back.',
    ageMinutes: 60 * 24 * 11
  },
  {
    id: 'ag_digest',
    name: 'Monday Digest',
    slug: 'monday-digest',
    description: 'Turns product tables into a weekly readout with honest caveats and one recommendation.',
    model: 'deepseek-v3',
    specialists: ['data-alchemist'],
    skills: ['sql-analyst', 'data-viz'],
    tools: ['sql_query', 'read_file', 'write_file'],
    project: 'Internal R&D',
    tags: ['analytics', 'weekly'],
    color: '#8be0c6',
    guardrails: { budget: 0.3, maxTokens: 4000, approvalOver: 0.35, timeoutMin: 25, humanInLoop: true, allowedDomains: [], outputFormat: 'report', allowWrite: false },
    corePrompt:
      'Build the weekly product digest: activation, retention curve, top three support themes. Flag data quality issues before insight. Recommend exactly one action for the coming week and say what would make that recommendation wrong.',
    ageMinutes: 60 * 24 * 14
  }
];

const PROMPT_V1 = {
  ag_checkout:
    'Write end-to-end tests for the checkout flow. Fix failing tests. Keep the suite green and report what you changed.',
  ag_pricing:
    'Research the target company’s pricing and write a summary for the team. Include sources where possible and keep it under a page.',
  ag_schema:
    'Look at the slow database queries and suggest indexes that would make reporting faster. Include the SQL you would add.',
  ag_scrape:
    'Scrape the competitor pricing pages and return the prices as JSON. Handle blocks automatically.',
  ag_nightwatch:
    'Review this branch for security problems and write a short report for the release channel.',
  ag_digest:
    'Summarise the weekly product metrics into an email for the team. Include the most important numbers.'
};

const RUN_TASKS = {
  ag_checkout: [
    'Discount codes stack twice when an item is removed from the cart. Reproduce, test, patch.',
    'Guest checkout returns a 500 on address autofill in Safari. Find it, prove it, fix it.',
    'Pay-with-wallet fails when the cart total is exactly zero. Add coverage and a guard.',
    'Coupon field accepts expired codes after the session refreshes. Reproduce and fix.'
  ],
  ag_pricing: [
    'Dossier on Fleetbase: pricing, ICP, hiring signals, and the three risks we should price in.',
    'Competitive pricing teardown of the top three agent-observability vendors.',
    'Is the $24/mo pro tier defensible? Build the evidence pack.',
    'Dossier on Vercel’s AI observability positioning and what it leaves open.'
  ],
  ag_schema: [
    'Reporting query pp_weekly is at 8.2s. Find the plan, propose the index, ship the migration.',
    'Design the events table partition strategy for 400M rows without breaking dashboards.',
    'The runs index is causing write amplification on ingest. Prove it and propose the fix.',
    'Audit all foreign keys on the billing tables and ship the missing indexes.'
  ],
  ag_scrape: [
    'Collect the public pricing pages from the allowlist and return the JSON manifest.',
    'Check whether competitor-a.com changed their enterprise tier this week.',
    'Extract the feature matrix from the three allowlisted pricing pages.',
    'Verify robots.txt compliance for the new competitor list before crawling.'
  ],
  ag_nightwatch: [
    'Threat-model the payment webhook branch. Rank findings and write the on-call note.',
    'Hunt for secret leaks in the newly added integration configs.',
    'Review the new file upload endpoint for path traversal and content-type abuse.',
    'Write the release risk note for the auth refactor going out Thursday.'
  ],
  ag_digest: [
    'Build the Monday product digest. Flag data quality issues before insight.',
    'Find why week-2 retention dropped 4 points and say what would make you wrong.',
    'Summarise support themes for the last 14 days with one recommended action.',
    'Produce the monthly activation readout with the caveat attached.'
  ]
};

const HISTORICAL_STATUSES = [
  ['success', 'success', 'success', 'failed'],
  ['success', 'success', 'success', 'success'],
  ['success', 'success', 'failed', 'success'],
  ['success', 'killed', 'success', 'failed'],
  ['success', 'success', 'success', 'success'],
  ['success', 'failed', 'success', 'success']
];

const TOOL_LABELS = {
  ag_checkout: 'playwright.run',
  ag_pricing: 'http_fetch',
  ag_schema: 'sql_query.explain',
  ag_scrape: 'http_fetch',
  ag_nightwatch: 'read_file',
  ag_digest: 'sql_query'
};

const TOOL_ERRORS = {
  ag_checkout: 'playwright: timeout waiting for [data-qa=confirm]',
  ag_pricing: 'http_fetch: 429 rate limited by target host',
  ag_schema: 'sql_query: canceling statement due to statement timeout',
  ag_scrape: 'http_fetch: 403 waf_signal on target host',
  ag_nightwatch: 'bash: grep exited 1 (no matches)',
  ag_digest: 'sql_query: column "activation_7d" does not exist'
};

const FINISH_TEXT = {
  success: 'Succeeded',
  failed: 'Failed',
  killed: 'Killed by operator',
  cancelled: 'Cancelled',
  running: 'Running',
  queued: 'Queued',
  paused: 'Paused',
  pending_approval: 'Awaiting approval'
};

function seed(db) {
  const already = db.prepare('SELECT COUNT(*) AS c FROM settings').get().c;
  if (already > 0) return;

  const rnd = mulberry32(20261202);
  const now = nowIso();

  const setStmt = db.prepare('INSERT INTO settings(key,value) VALUES (?,?)');
  const settings = {
    spendCap: 25,
    concurrency: 4,
    approvalThreshold: 0.35,
    retention: '7d',
    residency: 'us-east-1',
    piiScrub: true,
    ambient: true,
    workspaceName: 'Fleet Command',
    onboardingDone: false
  };
  Object.entries(settings).forEach(([k, v]) => setStmt.run(k, JSON.stringify(v)));

  db.prepare('INSERT INTO users(id,email,name,avatar,plan,created_at) VALUES (?,?,?,?,?,?)').run(
    DEMO_USER.id,
    DEMO_USER.email,
    DEMO_USER.name,
    DEMO_USER.avatar,
    DEMO_USER.plan,
    ago(60 * 24 * 30)
  );

  const insAgent = db.prepare(`INSERT INTO agents(id,name,slug,description,model,core_prompt,specialists,skills,tools,guardrails,project,tags,color,status,version,created_by,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'active',2,'demo',?,?)`);
  const insVersion = db.prepare(`INSERT INTO agent_versions(agent_id,version,core_prompt,config,note,created_by,created_at) VALUES (?,?,?,?,?,?,?)`);
  const insRun = db.prepare(`INSERT INTO runs(id,agent_id,agent_name,mode,model,status,trigger,task,prompt_snapshot,started_at,ended_at,elapsed,est,tokens_in,tokens_out,cost,health,tool_calls,tool_errors,last_error,project,version,result)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insEvent = db.prepare(`INSERT INTO run_events(run_id,ts,type,label,detail,duration_ms,severity) VALUES (?,?,?,?,?,?,?)`);

  AGENT_SEEDS.forEach((a, index) => {
    const createdAt = ago(a.ageMinutes + 60 * 24 * 2);
    const updatedAt = ago(a.ageMinutes);
    const guard = JSON.stringify(a.guardrails);
    const config = JSON.stringify({
      name: a.name,
      description: a.description,
      model: a.model,
      specialists: a.specialists,
      skills: a.skills,
      tools: a.tools,
      guardrails: a.guardrails,
      project: a.project,
      tags: a.tags,
      color: a.color
    });
    insAgent.run(
      a.id,
      a.name,
      a.slug,
      a.description,
      a.model,
      a.corePrompt,
      JSON.stringify(a.specialists),
      JSON.stringify(a.skills),
      JSON.stringify(a.tools),
      guard,
      a.project,
      JSON.stringify(a.tags),
      a.color,
      createdAt,
      updatedAt
    );
    insVersion.run(a.id, 1, PROMPT_V1[a.id], config, 'Initial draft from the template library.', 'demo', ago(a.ageMinutes + 60 * 24 * 2));
    insVersion.run(
      a.id,
      2,
      a.corePrompt,
      config,
      index % 2 === 0 ? 'Tightened the mission and added the done-means section.' : 'Added evidence rules after a run produced uncited claims.',
      'demo',
      updatedAt
    );
  });

  // ---- historical runs -------------------------------------------------
  let runSeq = 1;
  AGENT_SEEDS.forEach((agent, ai) => {
    const statuses = HISTORICAL_STATUSES[ai];
    const model = MODEL_BY_ID[agent.model];
    for (let i = 0; i < 4; i++) {
      const status = statuses[i];
      const startMinutesAgo = 60 * 24 * (5 - i) - ai * 73 - 40 + Math.floor(rnd() * 30);
      const elapsed = Math.round(180 + rnd() * 620);
      const tokensIn = Math.round(9000 + rnd() * 42000);
      const tokensOut = Math.round(1200 + rnd() * 7800);
      const cost = (tokensIn / 1e6) * model.in + (tokensOut / 1e6) * model.out;
      const health = status === 'failed' ? Math.round(38 + rnd() * 28) : status === 'killed' ? Math.round(58 + rnd() * 20) : Math.round(84 + rnd() * 16);
      const toolCalls = Math.round(4 + rnd() * 14);
      const errs = status === 'success' ? {} : { [TOOL_LABELS[agent.id].split('.')[0]]: Math.round(1 + rnd() * 3) };
      const id = 'run_' + String(runSeq++).padStart(3, '0');
      const startedAt = new Date(Date.now() - startMinutesAgo * 60000).toISOString();
      const endedAt = new Date(new Date(startedAt).getTime() + elapsed * 1000).toISOString();
      const task = RUN_TASKS[agent.id][i % RUN_TASKS[agent.id].length];
      insRun.run(
        id,
        agent.id,
        agent.name,
        'live',
        agent.model,
        status,
        i % 3 === 0 ? 'schedule' : 'manual',
        task,
        '',
        startedAt,
        endedAt,
        elapsed,
        elapsed,
        tokensIn,
        tokensOut,
        cost,
        health,
        toolCalls,
        JSON.stringify(errs),
        errs && Object.keys(errs).length ? TOOL_ERRORS[agent.id] : null,
        agent.project,
        2,
        status === 'success' ? 'Deliverable attached to the run log. ' + task.slice(0, 90) : null
      );
      insEvent.run(id, startedAt, 'run', 'Run started', `${agent.model} · version 2 · ${i % 3 === 0 ? 'schedule' : 'manual'} trigger`, null, 'info');
      insEvent.run(
        id,
        new Date(new Date(startedAt).getTime() + 4000).toISOString(),
        'prompt',
        'Prompt compiled',
        `${(3200 + ai * 900).toLocaleString()} tokens · 7 sections`,
        380,
        'info'
      );
      for (let t = 0; t < Math.min(3, toolCalls); t++) {
        const at = new Date(new Date(startedAt).getTime() + 20000 + t * 45000).toISOString();
        const broken = status !== 'success' && t === 0;
        insEvent.run(
          id,
          at,
          'tool',
          TOOL_LABELS[agent.id],
          broken ? TOOL_ERRORS[agent.id] : 'ok · ' + (Math.round(120 + rnd() * 2400)) + 'ms',
          Math.round(800 + rnd() * 3200),
          broken ? 'error' : 'info'
        );
      }
      insEvent.run(
        id,
        endedAt,
        'finish',
        FINISH_TEXT[status],
        status === 'success' ? `${tokensOut.toLocaleString()} tokens out · $${cost.toFixed(3)}` : TOOL_ERRORS[agent.id],
        null,
        status === 'success' ? 'info' : 'error'
      );
    }
  });

  // ---- live + queued + pending runs ------------------------------------
  const liveSeeds = [
    {
      id: 'run_live_1',
      agent: AGENT_SEEDS[0],
      status: 'running',
      startedMinAgo: 1.6,
      elapsed: 96,
      est: 340,
      tokensIn: 18400,
      tokensOut: 3100,
      health: 91,
      calls: 5,
      errs: { playwright: 1 },
      lastError: 'playwright: timeout waiting for [data-qa=apply-code]',
      task: 'Discount codes stack twice when an item is removed from the cart. Reproduce, test, patch.'
    },
    {
      id: 'run_live_2',
      agent: AGENT_SEEDS[1],
      status: 'running',
      startedMinAgo: 3.6,
      elapsed: 214,
      est: 520,
      tokensIn: 41200,
      tokensOut: 6400,
      health: 96,
      calls: 9,
      errs: {},
      lastError: null,
      task: 'Dossier on Fleetbase: pricing, ICP, hiring signals, and the three risks we should price in.'
    },
    {
      id: 'run_live_3',
      agent: AGENT_SEEDS[4],
      status: 'running',
      startedMinAgo: 0.8,
      elapsed: 47,
      est: 380,
      tokensIn: 7200,
      tokensOut: 900,
      health: 98,
      calls: 2,
      errs: {},
      lastError: null,
      task: 'Threat-model the payment webhook branch. Rank findings and write the on-call note.'
    },
    {
      id: 'run_live_4',
      agent: AGENT_SEEDS[5],
      status: 'queued',
      startedMinAgo: 0,
      elapsed: 0,
      est: 300,
      tokensIn: 0,
      tokensOut: 0,
      health: 97,
      calls: 0,
      errs: {},
      lastError: null,
      estCost: 0.061,
      task: 'Build the Monday product digest. Flag data quality issues before insight.'
    },
    {
      id: 'run_live_5',
      agent: AGENT_SEEDS[2],
      status: 'pending_approval',
      startedMinAgo: 0,
      elapsed: 0,
      est: 420,
      tokensIn: 0,
      tokensOut: 0,
      health: 97,
      calls: 0,
      errs: {},
      lastError: null,
      estCost: 0.442,
      task: 'Design the events table partition strategy for 400M rows without breaking dashboards.'
    }
  ];

  liveSeeds.forEach((r) => {
    const model = MODEL_BY_ID[r.agent.model];
    const cost = r.estCost !== undefined ? r.estCost : (r.tokensIn / 1e6) * model.in + (r.tokensOut / 1e6) * model.out;
    const startedAt = new Date(Date.now() - r.startedMinAgo * 60000).toISOString();
    insRun.run(
      r.id,
      r.agent.id,
      r.agent.name,
      'live',
      r.agent.model,
      r.status,
      'manual',
      r.task,
      '',
      startedAt,
      null,
      r.elapsed,
      r.est,
      r.tokensIn,
      r.tokensOut,
      cost,
      r.health,
      r.calls,
      JSON.stringify(r.errs),
      r.lastError,
      r.agent.project,
      2,
      null
    );
    if (r.status !== 'queued' && r.status !== 'pending_approval') {
      insEvent.run(r.id, startedAt, 'run', 'Run started', `${r.agent.model} · version 2 · manual trigger`, null, 'info');
      insEvent.run(r.id, new Date(new Date(startedAt).getTime() + 3000).toISOString(), 'prompt', 'Prompt compiled', '4,180 tokens · 7 sections', 340, 'info');
      insEvent.run(r.id, new Date(new Date(startedAt).getTime() + 22000).toISOString(), 'tool', TOOL_LABELS[r.agent.id], 'ok · 1.4s', 1420, 'info');
      if (r.lastError) {
        insEvent.run(r.id, new Date(new Date(startedAt).getTime() + 46000).toISOString(), 'tool', TOOL_LABELS[r.agent.id], r.lastError, 30100, 'error');
      }
    }
  });

  // ---- audit chain (chronological) -------------------------------------
  const auditSeeds = [
    { ts: ago(60 * 24 * 4), actor: 'Demo Pilot', action: 'agent.create', target: 'Checkout Tester', meta: { version: 1 } },
    { ts: ago(60 * 24 * 3), actor: 'Demo Pilot', action: 'agent.update', target: 'Checkout Tester', meta: { version: 2 } },
    { ts: ago(60 * 45), actor: 'Demo Pilot', action: 'approval.grant', target: 'Pricing Researcher · competitive dossier', meta: { estimate: 0.28 } },
    { ts: ago(60 * 24 * 2), actor: 'Demo Pilot', action: 'run.kill', target: 'WAF Whisperer · pricing sweep', meta: { reason: 'robots.txt refusal' } },
    { ts: ago(60 * 20), actor: 'Copilot', action: 'run.kill', target: 'Checkout Tester · projection breach', meta: { saved: 0.31 } },
    { ts: ago(60 * 8), actor: 'Demo Pilot', action: 'settings.update', target: 'session cap → $25.00', meta: { field: 'spendCap' } },
    { ts: ago(60 * 5), actor: 'Demo Pilot', action: 'agent.update', target: 'Pricing Researcher', meta: { version: 2 } },
    { ts: ago(60 * 2), actor: 'Demo Pilot', action: 'run.create', target: 'Nightwatch · payment webhook branch', meta: { estimate: 0.19 } }
  ];
  auditSeeds.forEach((a) => appendAudit(db, a));

  // ---- academy progress ------------------------------------------------
  const insProgress = db.prepare(
    'INSERT INTO lesson_progress(user_id,lesson_slug,status,score,minutes,updated_at) VALUES (?,?,?,?,?,?)'
  );
  insProgress.run('u_demo', 'what-an-agent-is', 'complete', 100, 6, ago(60 * 24 * 2));
  insProgress.run('u_demo', 'the-prompt-is-the-product', 'complete', 50, 8, ago(60 * 26));
  insProgress.run('u_demo', 'tools-have-consequences', 'started', 0, 2, ago(60 * 3));

  // ---- schedules -------------------------------------------------------
  const insSched = db.prepare(
    'INSERT INTO schedules(id,name,agent_id,cadence,next_run,last_status,paused,created_at) VALUES (?,?,?,?,?,?,?,?)'
  );
  insSched.run('sch_nightly', 'Nightly regression', 'ag_checkout', 'Daily · 02:00 UTC', 'in 6h 12m', 'success', 0, ago(60 * 24 * 20));
  insSched.run('sch_digest', 'Monday digest', 'ag_digest', 'Mondays · 08:00 UTC', 'in 3d 4h', 'success', 0, ago(60 * 24 * 18));
  insSched.run('sch_pricing', 'Weekly pricing sweep', 'ag_pricing', 'Mondays · 09:30 UTC', 'in 3d 5h', 'failed', 1, ago(60 * 24 * 12));
}

export function readSettings(db) {
  const rows = (db || getDb()).prepare('SELECT key,value FROM settings').all();
  const out = {};
  for (const row of rows) {
    try {
      out[row.key] = JSON.parse(row.value);
    } catch (e) {
      out[row.key] = row.value;
    }
  }
  return out;
}

export function writeSetting(key, value, db) {
  (db || getDb())
    .prepare('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .run(key, JSON.stringify(value));
}

export { DB_FILE, nowIso, ago, iso, FINISH_TEXT };
