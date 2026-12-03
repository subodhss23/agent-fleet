#!/usr/bin/env node
/**
 * Agent Fleet smoke test.
 * Assumes the app is running (npm run dev). Exercises auth, pages, APIs and the
 * Studio write path. Exits non-zero on the first hard failure.
 *
 *   npm run dev        # terminal 1
 *   npm run smoke      # terminal 2
 */

const BASE = process.env.AF_BASE_URL || 'http://localhost:3102';
let cookie = '';
let failures = 0;
let checks = 0;

function ok(name, extra = '') {
  checks++;
  console.log(`  \x1b[32m✓\x1b[0m ${name}${extra ? ' — ' + extra : ''}`);
}
function fail(name, detail) {
  checks++;
  failures++;
  console.log(`  \x1b[31m✗\x1b[0m ${name} — ${detail}`);
}
async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + path, { ...options, headers, redirect: 'manual' });
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of setCookie) {
    if (c.startsWith('af_session=')) cookie = c.split(';')[0];
  }
  return res;
}
async function page(name, path, marker) {
  const res = await request(path);
  const text = await res.text();
  const status = res.status;
  if (status >= 200 && status < 400 && text.includes(marker)) ok(`page ${name}`, `HTTP ${status}`);
  else fail(`page ${name}`, `HTTP ${status}, marker "${marker}" ${text.includes(marker) ? 'found' : 'missing'}`);
}
async function json(name, path, options, predicate) {
  const res = await request(path, options);
  let data = {};
  try {
    data = await res.json();
  } catch (e) {
    fail(name, `HTTP ${res.status}, non-JSON body`);
    return null;
  }
  if (predicate(data, res)) ok(name);
  else fail(name, `HTTP ${res.status} → ${JSON.stringify(data).slice(0, 180)}`);
  return data;
}

console.log('\nAGENT FLEET — smoke test @ ' + BASE + '\n');

// 1. Unauthenticated surface
{
  const res = await request('/deck');
  if (res.status >= 300 && res.status < 400) ok('unauthenticated /deck redirects');
  else fail('unauthenticated /deck redirects', 'HTTP ' + res.status);
  const api = await request('/api/state');
  if (api.status === 401) ok('unauthenticated /api/state is 401');
  else fail('unauthenticated /api/state is 401', 'HTTP ' + api.status);
}

// 2. Demo auth
{
  const res = await request('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
  const data = await res.json();
  if (res.ok && data.ok && cookie) ok('demo session cookie issued');
  else fail('demo session cookie issued', JSON.stringify(data));
}

// 3. Pages
await page('deck', '/deck', 'Fleet radar');
await page('hangar', '/agents', 'every agent on the board');
await page('studio', '/agents/ag_checkout', 'Compiled prompt');
await page('academy', '/academy', 'Flight school');
await page('lesson', '/academy/what-an-agent-is', 'Checkpoint');
await page('runs', '/runs', 'flight recorder');
await page('analytics', '/analytics', 'not the vibes');
await page('playground', '/playground', 'Break it in the');
await page('library', '/library', 'good parts');
await page('approvals', '/approvals', 'Sign before it');
await page('budgets', '/budgets', 'itemised');
await page('audit', '/audit', 'paper trail');
await page('settings', '/settings', 'Cockpit');

// 4. Live data APIs
await json('state snapshot', '/api/state', {}, (d) => d.t === 'snap' && Array.isArray(d.agents) && d.agents.length >= 6);
await json('runs list', '/api/runs?limit=10', {}, (d) => d.ok && Array.isArray(d.runs) && d.runs.length > 0);
await json('analytics', '/api/analytics', {}, (d) => d.ok && d.analytics && Array.isArray(d.budgets));
await json('audit verify', '/api/audit/verify', {}, (d) => d.ok && d.chain && typeof d.chain.ok === 'boolean');
await json('board report', '/api/report', {}, (d) => d.ok && d.markdown.includes('Agent Fleet'));

// 5. Studio write path: create → update → version → restore → archive
let agentId = null;
{
  const body = {
    name: 'Smoke Agent ' + Date.now().toString(36),
    description: 'Created by the smoke test. Safe to archive.',
    model: 'claude-sonnet-4',
    corePrompt: 'Smoke mission. '.repeat(160),
    specialists: ['qa-slinger'],
    skills: ['playwright-testing'],
    tools: ['playwright', 'read_file'],
    project: 'Internal R&D',
    tags: ['smoke'],
    guardrails: { budget: 5, maxTokens: 60000, approvalOver: 3.5 }
  };
  const created = await json('create agent', '/api/agents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }, (d) => d.ok && d.agent && d.agent.version === 1);
  agentId = created?.agent?.id;

  if (agentId) {
    const updated = await json('update agent → v2', '/api/agents/' + agentId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ corePrompt: 'Smoke mission v2. ' + 'x'.repeat(900), note: 'Smoke test update.' })
    }, (d) => d.ok && d.changed && d.agent.version === 2);
    await json('diff/version list', '/api/agents/' + agentId + '/versions', {}, (d) => d.ok && d.versions.length === 2);
    await json('restore v1', '/api/agents/' + agentId + '/versions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 1 })
    }, (d) => d.ok && d.agent.version === 3);
    await json('duplicate agent', '/api/agents/' + agentId + '/duplicate', { method: 'POST' }, (d) => d.ok && d.agent.id !== agentId);
    const run = await json('start gated run', '/api/agents/' + agentId + '/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task: 'Smoke run — should be held for approval because of the output ceiling.' })
    }, (d) => d.ok && d.gated === true && d.run.status === 'pending_approval');
    if (run?.run?.id) {
      await json('approve run', '/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'approve', id: run.run.id })
      }, (d) => d.ok);
    }
    await json('archive agent', '/api/agents/' + agentId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'archived' })
    }, (d) => d.ok && d.agent.status === 'archived');
  }
}

// 6. Academy gating + progress
await json('complete a free lesson', '/api/lessons/progress', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ slug: 'tools-have-consequences', complete: true, score: 100, minutes: 7 })
}, (d) => d.ok && d.progress['tools-have-consequences'].status === 'complete');
{
  const res = await request('/api/lessons/progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug: 'context-engineering', complete: true, score: 100 })
  });
  const data = await res.json();
  if ((res.status === 403 && data.error === 'AF-4030') || data.ok) ok('pro lesson gate responds');
  else fail('pro lesson gate responds', JSON.stringify(data));
}

// 7. Settings + audit
await json('update settings', '/api/action', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ kind: 'settings', patch: { spendCap: 26, approvalThreshold: 0.35 } })
}, (d) => d.ok && d.settings.spendCap === 26);
await json('audit chain intact', '/api/audit/verify', {}, (d) => d.ok && d.chain.ok === true);

console.log('\n' + (failures ? `\x1b[31m${failures} failure(s)\x1b[0m` : '\x1b[32mall checks passed\x1b[0m') + ` · ${checks}/${checks} run\n`);
process.exit(failures ? 1 : 0);
