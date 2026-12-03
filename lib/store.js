// Data access layer. Every screen and API goes through here so the storage engine
// (SQLite now, Postgres later) stays behind one seam.

import crypto from 'node:crypto';
import { getDb, readSettings, writeSetting } from './db';
import { appendAudit, verifyChain } from './audit';
import { normalizeAgent, estimateRun, composeAgent } from './prompts';
import { MODEL_BY_ID } from './constants';

const json = (value, fallback) => {
  try {
    return JSON.parse(value);
  } catch (e) {
    return fallback;
  }
};

function nid(prefix) {
  return prefix + crypto.randomBytes(5).toString('hex');
}

function nowIso() {
  return new Date().toISOString();
}

export function rowToAgent(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    model: row.model,
    corePrompt: row.core_prompt || '',
    specialists: json(row.specialists, []),
    skills: json(row.skills, []),
    tools: json(row.tools, []),
    guardrails: json(row.guardrails, {}),
    project: row.project,
    tags: json(row.tags, []),
    color: row.color,
    status: row.status,
    version: row.version,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function serializeAgent(agent) {
  const cfg = {
    name: agent.name,
    description: agent.description,
    model: agent.model,
    specialists: agent.specialists,
    skills: agent.skills,
    tools: agent.tools,
    guardrails: agent.guardrails,
    project: agent.project,
    tags: agent.tags,
    color: agent.color
  };
  return cfg;
}

export function listAgents(options = {}) {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM agents ORDER BY status ASC, created_at ASC').all();
  const agents = rows.map(rowToAgent);
  const filtered = options.includeArchived ? agents : agents.filter((a) => a.status !== 'archived');
  return filtered;
}

export function getAgent(id) {
  const db = getDb();
  return rowToAgent(db.prepare('SELECT * FROM agents WHERE id = ?').get(id));
}

export function createAgent(input, actor = 'Demo Pilot') {
  const db = getDb();
  const agent = normalizeAgent(input);
  if (!agent.name || agent.name === 'Untitled agent') {
    const err = new Error('Give the agent a name first.');
    err.code = 'AF-3002';
    throw err;
  }
  const id = nid('ag_');
  const ts = nowIso();
  db.prepare(
    `INSERT INTO agents(id,name,slug,description,model,core_prompt,specialists,skills,tools,guardrails,project,tags,color,status,version,created_by,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'active',1,?,?,?)`
  ).run(
    id,
    agent.name,
    agent.slug,
    agent.description,
    agent.model,
    agent.corePrompt,
    JSON.stringify(agent.specialists),
    JSON.stringify(agent.skills),
    JSON.stringify(agent.tools),
    JSON.stringify(agent.guardrails),
    agent.project,
    JSON.stringify(agent.tags),
    agent.color,
    actor,
    ts,
    ts
  );
  db.prepare(
    'INSERT INTO agent_versions(agent_id,version,core_prompt,config,note,created_by,created_at) VALUES (?,?,?,?,?,?,?)'
  ).run(id, 1, agent.corePrompt, JSON.stringify(serializeAgent(agent)), input.note || 'First version.', actor, ts);
  appendAudit(db, { actor, action: 'agent.create', target: agent.name, meta: { agentId: id, version: 1 } });
  return getAgent(id);
}

export function updateAgent(id, input, actor = 'Demo Pilot') {
  const db = getDb();
  const existing = getAgent(id);
  if (!existing) return null;
  const merged = normalizeAgent({ ...existing, ...input, guardrails: { ...existing.guardrails, ...(input.guardrails || {}) } });
  const before = JSON.stringify(serializeAgent(existing)) + existing.corePrompt;
  const after = JSON.stringify(serializeAgent(merged)) + merged.corePrompt;
  if (before === after) {
    return { agent: existing, changed: false, version: existing.version };
  }
  const nextVersion = existing.version + 1;
  const ts = nowIso();
  db.prepare(
    `UPDATE agents SET name=?, slug=?, description=?, model=?, core_prompt=?, specialists=?, skills=?, tools=?, guardrails=?, project=?, tags=?, color=?, status=?, version=?, updated_at=? WHERE id=?`
  ).run(
    merged.name,
    merged.slug,
    merged.description,
    merged.model,
    merged.corePrompt,
    JSON.stringify(merged.specialists),
    JSON.stringify(merged.skills),
    JSON.stringify(merged.tools),
    JSON.stringify(merged.guardrails),
    merged.project,
    JSON.stringify(merged.tags),
    merged.color,
    merged.status,
    nextVersion,
    ts,
    id
  );
  db.prepare(
    'INSERT INTO agent_versions(agent_id,version,core_prompt,config,note,created_by,created_at) VALUES (?,?,?,?,?,?,?)'
  ).run(id, nextVersion, merged.corePrompt, JSON.stringify(serializeAgent(merged)), input.note || 'Updated in the Studio.', actor, ts);
  appendAudit(db, { actor, action: 'agent.update', target: merged.name, meta: { agentId: id, version: nextVersion } });
  return { agent: getAgent(id), changed: true, version: nextVersion };
}

export function archiveAgent(id, archived, actor = 'Demo Pilot') {
  const db = getDb();
  const agent = getAgent(id);
  if (!agent) return null;
  const ts = nowIso();
  db.prepare('UPDATE agents SET status=?, updated_at=? WHERE id=?').run(archived ? 'archived' : 'active', ts, id);
  appendAudit(db, { actor, action: archived ? 'agent.archive' : 'agent.restore', target: agent.name, meta: { agentId: id } });
  return getAgent(id);
}

export function duplicateAgent(id, actor = 'Demo Pilot') {
  const agent = getAgent(id);
  if (!agent) return null;
  const copy = { ...agent, name: agent.name + ' (copy)', slug: agent.slug + '-copy' };
  delete copy.id;
  delete copy.version;
  return createAgent({ ...copy, note: `Cloned from ${agent.name} v${agent.version}.` }, actor);
}

export function listVersions(agentId) {
  const db = getDb();
  return db
    .prepare('SELECT id,agent_id,version,core_prompt,config,note,created_by,created_at FROM agent_versions WHERE agent_id=? ORDER BY version DESC')
    .all(agentId)
    .map((row) => ({
      id: row.id,
      agentId: row.agent_id,
      version: row.version,
      corePrompt: row.core_prompt,
      config: json(row.config, {}),
      note: row.note,
      createdBy: row.created_by,
      createdAt: row.created_at
    }));
}

export function restoreVersion(agentId, version, actor = 'Demo Pilot') {
  const db = getDb();
  const row = db.prepare('SELECT * FROM agent_versions WHERE agent_id=? AND version=?').get(agentId, version);
  if (!row) return null;
  const config = json(row.config, {});
  const existing = getAgent(agentId);
  if (!existing) return null;
  const updated = updateAgent(
    agentId,
    { ...config, corePrompt: row.core_prompt, guardrails: { ...(config.guardrails || {}) } },
    actor
  );
  appendAudit(db, { actor, action: 'agent.restore', target: existing.name, meta: { agentId, fromVersion: version } });
  return updated;
}

// ---------------------------------------------------------------- runs

export function rowToRun(row) {
  if (!row) return null;
  return {
    id: row.id,
    agentId: row.agent_id,
    agentName: row.agent_name,
    mode: row.mode,
    model: row.model,
    status: row.status,
    trigger: row.trigger,
    task: row.task,
    promptSnapshot: row.prompt_snapshot,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    elapsed: row.elapsed,
    est: row.est,
    tokensIn: row.tokens_in,
    tokensOut: row.tokens_out,
    cost: row.cost,
    health: row.health,
    toolCalls: row.tool_calls,
    toolErrors: json(row.tool_errors, {}),
    lastError: row.last_error,
    project: row.project,
    version: row.version,
    result: row.result
  };
}

export function createRun(input, actor = 'Demo Pilot') {
  const db = getDb();
  const agent = input.agent || getAgent(input.agentId);
  if (!agent) {
    const err = new Error('Agent not found.');
    err.code = 'AF-4044';
    throw err;
  }
  const estimate = estimateRun(agent, { taskTokens: Math.max(120, Math.round((input.task || '').length / 4) + 220) });
  const project = agent.project;
  const gate = input.forceStatus
    ? input.forceStatus
    : estimate.cost > Number(readSettings(db).approvalThreshold || 0.35)
      ? 'pending_approval'
      : 'queued';
  const id = nid('run_');
  const ts = nowIso();
  db.prepare(
    `INSERT INTO runs(id,agent_id,agent_name,mode,model,status,trigger,task,prompt_snapshot,started_at,ended_at,elapsed,est,tokens_in,tokens_out,cost,health,tool_calls,tool_errors,last_error,project,version,result)
     VALUES (?,?,?,?,?,?,?,?,?,?,NULL,0,?,0,0,?,97,0,'{}',NULL,?,?,NULL)`
  ).run(
    id,
    agent.id,
    agent.name,
    input.mode || 'live',
    agent.model,
    gate,
    input.trigger || 'manual',
    String(input.task || '').slice(0, 4000),
    estimate.text,
    ts,
    estimate.estSeconds || 300,
    estimate.cost,
    project,
    agent.version
  );
  if (gate === 'queued' || gate === 'running') {
    addRunEvent(id, { type: 'run', label: 'Run created', detail: `${agent.model} · v${agent.version} · ${input.trigger || 'manual'} trigger`, severity: 'info' });
  } else {
    addRunEvent(id, {
      type: 'guard',
      label: 'Held for approval',
      detail: `Estimated $${estimate.cost.toFixed(3)} exceeds the $${Number(readSettings(db).approvalThreshold).toFixed(2)} threshold.`,
      severity: 'warn'
    });
  }
  appendAudit(db, {
    actor,
    action: gate === 'pending_approval' ? 'run.submit_review' : 'run.create',
    target: `${agent.name} · ${String(input.task || '').slice(0, 64)}`,
    meta: { runId: id, estimate: Number(estimate.cost.toFixed(4)), mode: input.mode || 'live' }
  });
  return { run: getRun(id), estimate };
}

export function getRun(id) {
  const db = getDb();
  return rowToRun(db.prepare('SELECT * FROM runs WHERE id=?').get(id));
}

export function listRuns(options = {}) {
  const db = getDb();
  const limit = Math.min(500, Math.max(1, Number(options.limit) || 200));
  let sql = 'SELECT * FROM runs';
  const where = [];
  const params = [];
  if (options.mode) {
    where.push('mode = ?');
    params.push(options.mode);
  }
  if (options.status) {
    where.push('status = ?');
    params.push(options.status);
  }
  if (options.agentId) {
    where.push('agent_id = ?');
    params.push(options.agentId);
  }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY started_at DESC LIMIT ' + limit;
  return db.prepare(sql).all(...params).map(rowToRun);
}

export function updateRun(id, fields) {
  const db = getDb();
  const keys = Object.keys(fields);
  if (!keys.length) return;
  const map = {
    status: 'status',
    elapsed: 'elapsed',
    tokensIn: 'tokens_in',
    tokensOut: 'tokens_out',
    cost: 'cost',
    health: 'health',
    toolCalls: 'tool_calls',
    toolErrors: 'tool_errors',
    lastError: 'last_error',
    endedAt: 'ended_at',
    est: 'est',
    result: 'result',
    promptSnapshot: 'prompt_snapshot'
  };
  const sets = [];
  const params = [];
  keys.forEach((k) => {
    if (!map[k]) return;
    sets.push(map[k] + '=?');
    params.push(k === 'toolErrors' ? JSON.stringify(fields[k] || {}) : fields[k]);
  });
  if (!sets.length) return;
  params.push(id);
  db.prepare('UPDATE runs SET ' + sets.join(',') + ' WHERE id=?').run(...params);
}

export function addRunEvent(runId, event) {
  const db = getDb();
  const ts = event.ts || nowIso();
  db.prepare('INSERT INTO run_events(run_id,ts,type,label,detail,duration_ms,severity) VALUES (?,?,?,?,?,?,?)').run(
    runId,
    ts,
    event.type || 'log',
    String(event.label || '').slice(0, 180),
    String(event.detail || '').slice(0, 600),
    event.durationMs == null ? null : event.durationMs,
    event.severity || 'info'
  );
}

export function listRunEvents(runId) {
  const db = getDb();
  return db
    .prepare('SELECT * FROM run_events WHERE run_id=? ORDER BY id ASC')
    .all(runId)
    .map((row) => ({
      id: row.id,
      ts: row.ts,
      type: row.type,
      label: row.label,
      detail: row.detail,
      durationMs: row.duration_ms,
      severity: row.severity
    }));
}

export function listActiveRuns() {
  const db = getDb();
  return db
    .prepare("SELECT * FROM runs WHERE status IN ('running','queued','pending_approval','paused') ORDER BY started_at ASC")
    .all()
    .map(rowToRun);
}

export function getTodayStats() {
  const db = getDb();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const row = db
    .prepare(
      `SELECT COUNT(*) AS runs,
              COALESCE(SUM(cost),0) AS cost,
              COALESCE(SUM(tokens_in),0) AS tin,
              COALESCE(SUM(tokens_out),0) AS tout,
              COALESCE(SUM(CASE WHEN status='success' THEN 1 ELSE 0 END),0) AS success,
              COALESCE(SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END),0) AS failed,
              COALESCE(SUM(CASE WHEN status IN ('success','failed','killed','cancelled') THEN 1 ELSE 0 END),0) AS finished
       FROM runs WHERE started_at >= ?`
    )
    .get(start.toISOString());
  return {
    runs: Number(row.runs || 0),
    cost: Number(row.cost || 0),
    tokensIn: Number(row.tin || 0),
    tokensOut: Number(row.tout || 0),
    success: Number(row.success || 0),
    failed: Number(row.failed || 0),
    finished: Number(row.finished || 0)
  };
}

// ---------------------------------------------------------------- academy

export function getProgress(userId) {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM lesson_progress WHERE user_id=?').all(userId);
  const out = {};
  rows.forEach((row) => {
    out[row.lesson_slug] = {
      status: row.status,
      score: row.score,
      minutes: row.minutes,
      updatedAt: row.updated_at
    };
  });
  return out;
}

export function touchLesson(userId, slug, fields = {}) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM lesson_progress WHERE user_id=? AND lesson_slug=?').get(userId, slug);
  const ts = nowIso();
  if (!existing) {
    db.prepare('INSERT INTO lesson_progress(user_id,lesson_slug,status,score,minutes,updated_at) VALUES (?,?,?,?,?,?)').run(
      userId,
      slug,
      fields.status || 'started',
      fields.score || 0,
      fields.minutes || 0,
      ts
    );
    return;
  }
  db.prepare('UPDATE lesson_progress SET status=?, score=?, minutes=?, updated_at=? WHERE id=?').run(
    fields.status || existing.status,
    Math.max(existing.score, fields.score || 0),
    Math.max(existing.minutes, fields.minutes || 0),
    ts,
    existing.id
  );
}

// ---------------------------------------------------------------- audit

export function listAudit(limit = 120) {
  const db = getDb();
  return db
    .prepare('SELECT * FROM audit ORDER BY id DESC LIMIT ?')
    .all(Math.min(500, limit))
    .map((row) => ({
      id: row.id,
      ts: row.ts,
      actor: row.actor,
      action: row.action,
      target: row.target,
      meta: json(row.meta, {}),
      hash: row.hash,
      prevHash: row.prev_hash
    }));
}

export function verifyAudit() {
  return verifyChain(getDb());
}

// ---------------------------------------------------------------- settings

export function getSettings() {
  return readSettings(getDb());
}

export function updateSettings(patch, actor = 'Demo Pilot') {
  const db = getDb();
  const allowed = ['spendCap', 'concurrency', 'approvalThreshold', 'retention', 'residency', 'piiScrub', 'ambient', 'workspaceName'];
  const clean = {};
  Object.entries(patch || {}).forEach(([k, v]) => {
    if (allowed.includes(k)) clean[k] = v;
  });
  Object.entries(clean).forEach(([k, v]) => writeSetting(k, v, db));
  appendAudit(db, { actor, action: 'settings.update', target: Object.keys(clean).join(', ') || 'none', meta: clean });
  return getSettings();
}

// ---------------------------------------------------------------- users

export function rowToUser(row) {
  if (!row) return null;
  return { id: row.id, email: row.email, name: row.name, avatar: row.avatar || initials(row.name), plan: row.plan, createdAt: row.created_at };
}

export function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function findUserByEmail(email) {
  const db = getDb();
  return rowToUser(db.prepare('SELECT * FROM users WHERE email=?').get(String(email || '').toLowerCase()));
}

export function getUser(id) {
  const db = getDb();
  return rowToUser(db.prepare('SELECT * FROM users WHERE id=?').get(id));
}

export function upsertUser(profile) {
  const db = getDb();
  const email = String(profile.email || '').toLowerCase();
  const existing = findUserByEmail(email);
  if (existing) return existing;
  const id = nid('u_');
  db.prepare('INSERT INTO users(id,email,name,avatar,plan,created_at) VALUES (?,?,?,?,?,?)').run(
    id,
    email,
    profile.name || email.split('@')[0],
    profile.avatar || initials(profile.name || email),
    profile.plan || 'free',
    nowIso()
  );
  return getUser(id);
}

export function setPlan(userId, plan) {
  const db = getDb();
  db.prepare('UPDATE users SET plan=? WHERE id=?').run(plan === 'pro' ? 'pro' : 'free', userId);
  return getUser(userId);
}

// ---------------------------------------------------------------- schedules

export function listSchedules() {
  const db = getDb();
  return db.prepare('SELECT * FROM schedules ORDER BY created_at ASC').all().map((row) => ({
    id: row.id,
    name: row.name,
    agentId: row.agent_id,
    cadence: row.cadence,
    nextRun: row.next_run,
    lastStatus: row.last_status,
    paused: Boolean(row.paused),
    createdAt: row.created_at
  }));
}

export function toggleSchedule(id) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM schedules WHERE id=?').get(id);
  if (!row) return null;
  db.prepare('UPDATE schedules SET paused=? WHERE id=?').run(row.paused ? 0 : 1, id);
  appendAudit(db, { actor: 'Demo Pilot', action: row.paused ? 'schedule.resume' : 'schedule.pause', target: row.name, meta: {} });
  return listSchedules().find((s) => s.id === id);
}

// ---------------------------------------------------------------- analytics

export function getAnalytics() {
  const runs = listRuns({ limit: 500 });
  const done = runs.filter((r) => ['success', 'failed', 'killed'].includes(r.status));
  const success = runs.filter((r) => r.status === 'success');
  const failed = runs.filter((r) => r.status === 'failed');
  const totalCost = runs.reduce((s, r) => s + r.cost, 0);
  const costPerSuccess = success.length ? totalCost / success.length : totalCost;
  const toolTotals = {};
  runs.forEach((r) => {
    Object.entries(r.toolErrors || {}).forEach(([tool, n]) => {
      toolTotals[tool] = (toolTotals[tool] || 0) + Number(n || 0);
    });
  });
  const byAgent = {};
  runs.forEach((r) => {
    byAgent[r.agentId] = byAgent[r.agentId] || { runs: 0, cost: 0, success: 0, failed: 0, name: r.agentName };
    const b = byAgent[r.agentId];
    b.runs++;
    b.cost += r.cost;
    if (r.status === 'success') b.success++;
    if (r.status === 'failed') b.failed++;
  });
  const byModel = {};
  runs.forEach((r) => {
    byModel[r.model] = byModel[r.model] || { runs: 0, cost: 0 };
    byModel[r.model].runs++;
    byModel[r.model].cost += r.cost;
  });
  const byProject = {};
  runs.forEach((r) => {
    byProject[r.project] = byProject[r.project] || { runs: 0, cost: 0, tokensIn: 0, tokensOut: 0, success: 0, failed: 0 };
    const b = byProject[r.project];
    b.runs++;
    b.cost += r.cost;
    b.tokensIn += r.tokensIn;
    b.tokensOut += r.tokensOut;
    if (r.status === 'success') b.success++;
    if (r.status === 'failed') b.failed++;
  });
  const byTool = {};
  runs.forEach((r) => {
    Object.keys(r.toolErrors || {}).forEach((tool) => {
      byTool[tool] = byTool[tool] || {};
      byTool[tool][r.agentName] = byTool[tool][r.agentName] || 0;
      byTool[tool][r.agentName] += r.toolErrors[tool];
    });
  });
  return {
    runs,
    totalRuns: runs.length,
    finished: done.length,
    successRate: done.length ? (success.length / done.length) * 100 : 0,
    totalCost,
    costPerSuccess,
    avgDuration: done.length ? done.reduce((s, r) => s + r.elapsed, 0) / done.length : 0,
    durations: done.map((r) => Math.round(r.elapsed)),
    tokensIn: runs.reduce((s, r) => s + r.tokensIn, 0),
    tokensOut: runs.reduce((s, r) => s + r.tokensOut, 0),
    toolTotals,
    byAgent,
    byModel,
    byProject,
    byTool,
    success: success.length,
    failed: failed.length
  };
}

export { MODEL_BY_ID, composeAgent };
