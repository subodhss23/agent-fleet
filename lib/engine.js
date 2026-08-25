'use strict';
const { getDb } = require('./db');
const F = require('./format');
const g = globalThis;

const MODEL_PRICE = {
  'muse-spark-1.2': { in: 1.25, out: 4.25, ctx: 200000, color: '#6669e8' },
  'hy3-free': { in: 0, out: 0, ctx: 200000, color: '#3fb968' },
  'gpt-4o': { in: 2.5, out: 10, ctx: 128000, color: '#d3a441' },
  'claude-sonnet': { in: 3, out: 15, ctx: 200000, color: '#ef6d68' }
};
const TOOLS = ['playwright', 'read_file', 'write_file', 'bash', 'http_fetch'];
const SPECIALISTS = ['Researcher','Product Marketer','System Architect','Coder (Next.js)','Coder (Python)','Tester (Playwright)','Docs Writer','Security Auditor','Data Analyst','Web Scraper','Support Triager'];
const SKILLS = ['python-expert','nextjs-14','playwright-testing','seo-audit','stealth-scraping','sql-analyst','technical-writing','deep-research','stripe-integration','tailwind-ui','docker-ops','prompt-caching'];
const PROJ_BUDGET = { 'Acme Corp': 1.20, 'Internal R&D': 0.80, 'Globex Ltd': 0.60, 'Platform': 0.40, 'New Business': 0.25, 'Unassigned': 0.20 };
const BASE_SPENT = { 'Acme Corp': 0.42, 'Internal R&D': 0.31, 'Globex Ltd': 0.22, 'Platform': 0.15, 'New Business': 0, 'Unassigned': 0 };

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clampH(h) { return Math.max(20, Math.min(100, Math.round(h))); }

function toolProfile(tags) {
  const k = tags[0];
  if (k === 'tester') return { playwright: 6, read_file: 2, grep: 1, bash: 1 };
  if (k === 'researcher') return { http_fetch: 6, read_file: 3 };
  if (k === 'docs') return { write_file: 4, http_fetch: 3, read_file: 2 };
  if (k === 'scraper') return { http_fetch: 6, bash: 3, playwright: 2 };
  if (k === 'coder' || k === 'nextjs') return { write_file: 4, bash: 3, read_file: 4 };
  return { read_file: 3, write_file: 2, sql: 2 };
}
function errChance(tags) {
  if (tags.indexOf('scraper') > -1) return .22;
  if (tags.indexOf('nextjs') > -1 || tags.indexOf('coder') > -1) return .16;
  return .05;
}

function getEngine() {
  if (g.__AF_ENGINE) return g.__AF_ENGINE;
  const db = getDb();

  const st = {
    agents: [],
    costHist: [0],
    histIn: [], histOut: [], histSpeed: [],
    durations: [214, 486, 322, 705, 158, 604, 268, 540, 390, 812, 455, 236, 668, 502],
    activity: [
      ['08:58', 'Renee Park', 'ran <b>Auth-Coder-Next</b> on muse-spark-1.2'],
      ['08:44', 'Jae Lin', 'forked <b>Checkout-Tester-01</b> → Checkout-Tester-02'],
      ['08:20', 'Subodh B.', 'killed <b>Mass-Scrape-v9</b> after policy deny']
    ],
    alerts: [
      { t: '08:41', msg: 'Guardrail soft warning: Scraper-Stealth-11 at 82% of token budget', type: 'warn' },
      { t: '08:12', msg: 'Nightly-Regress-0825 failed — playwright timeout at regress/auth.spec.ts:11', type: 'err' }
    ],
    findings: [],
    decisions: [
      { t: '07:58', who: 'Renee Park', txt: 'approved <b>SEO-Audit-Sweep</b> ($0.28 est)' },
      { t: '06:47', who: 'Subodh B.', txt: 'denied <b>Mass-Scrape-v9</b> — policy: robots override' }
    ],
    approvedToday: 2, deniedToday: 1,
    maxcon: 5, cap: 25, threshold: 0.35,
    tickN: 0, prevIn: 0, prevOut: 0,
    subs: new Set()
  };

  function hydrate(row) {
    let errs = {};
    try { errs = JSON.parse(row.errs || '{}'); } catch (e) { errs = {}; }
    return {
      id: row.id, name: row.name, tags: JSON.parse(row.tags || '[]'), model: row.model,
      status: row.status, elapsed: row.elapsed, est: row.est,
      tokensIn: row.tokens_in, tokensOut: row.tokens_out,
      speedHist: Array.from({ length: 12 }, function () { return rand(18, 60); }),
      health: row.health, proj: row.proj, calls: row.calls, toolErrors: errs,
      lastError: row.last_error, requester: row.requester,
      estCost: row.est_cost, estTok: row.est_tok
    };
  }

  st.agents = db.prepare('SELECT * FROM agents ORDER BY created_at, id').all().map(hydrate);
  st.prevIn = st.agents.reduce(function (s, a) { return s + a.tokensIn; }, 0);
  st.prevOut = st.agents.reduce(function(s,a){return s+a.tokensOut;},0);

  const updRun = db.prepare('UPDATE agents SET status=?, elapsed=?, tokens_in=?, tokens_out=?, speed=?, health=?, calls=?, errs=?, last_error=? WHERE id=?');
  const addEvent = db.prepare('INSERT INTO events(agent_id,ts,type,data) VALUES (?,?,?,?)');
  const addAudit = db.prepare('INSERT INTO audit(ts,actor,action,target) VALUES (?,?,?,?)');

  function audit(actor, action, target) {
    addAudit.run(F.nowHM(), actor, action, target);
  }
  function pushActivity(who, text) {
    st.activity.unshift([F.nowHM(), who, text]);
    if (st.activity.length > 24) st.activity.pop();
  }
  function pushAlert(msg, type) {
    st.alerts.unshift({ t: F.nowHM(), msg: msg, type: type || 'warn' });
    if (st.alerts.length > 16) st.alerts.pop();
  }
  function persistAgent(a) {
    try {
      updRun.run(a.status, Math.round(a.elapsed), Math.round(a.tokensIn), Math.round(a.tokensOut), Math.round(a.speed || 0), a.health === undefined ? 97 : a.health, a.calls || 0, JSON.stringify(a.toolErrors || {}), a.lastError, a.id);
    } catch (e) {
      console.error('PERSIST_FAIL', a.id, e.message);
    }
  }
  function broadcast() {
    const snap = snapshot();
    st.subs.forEach(function (fn) { try { fn(snap); } catch (e) {} });
  }

  function costOf(a) { const p = MODEL_PRICE[a.model]; return (a.tokensIn / 1e6) * p.in + (a.tokensOut / 1e6) * p.out; }

  function stepAgent(a) {
    if (a.status !== 'running') return;
    a.elapsed += 1.4;
    const speed = Math.max(4, a.speedHist[a.speedHist.length - 1] + rand(-6, 6));
    a.speedHist.push(speed); if (a.speedHist.length > 12) a.speedHist.shift();
    a.speed = speed;
    const outDelta = speed * 1.4, inDelta = outDelta * rand(.6, 1.3);
    a.tokensOut += outDelta; a.tokensIn += inDelta;
    if (Math.random() < .35) {
      a.calls += 1;
      if (Math.random() < errChance(a.tags)) {
        const t = a.tags.indexOf('scraper') > -1 ? pick(['http_fetch', 'bash']) : a.tags.indexOf('nextjs') > -1 ? 'playwright' : pick(TOOLS);
        a.toolErrors[t] = (a.toolErrors[t] || 0) + 1;
        a.lastError = t + ': ' + pick(['timeout after 30s', '403 waf_signal on target host', 'ECONNRESET on retry', 'selector not found: [data-qa=confirm]']);
      }
    }
    const totalErr = Object.values(a.toolErrors).reduce(function (x, y) { return x + y; }, 0);
    a.health = clampH(100 - (totalErr / Math.max(a.toolCalls, 1)) * 100);
    if (a.elapsed >= a.est) {
      a.status = (a.health < 60 || Math.random() < .12) ? 'failed' : 'success';
      st.durations.push(Math.round(a.elapsed)); if (st.durations.length > 40) st.durations.shift();
      addEvent.run(a.id, new Date().toISOString(), 'run_finished', JSON.stringify({ status: a.status, health: a.health }));
      audit('System', 'run.' + a.status, a.name);
      if (a.status === 'failed') pushAlert(a.name + ' failed — health ' + a.health + '% at completion', 'err');
      pushActivity('Fleet', '<b>' + a.name + '</b> ' + a.status + ' · ' + F.fmtK(a.tokensOut) + ' tok out');
      persistAgent(a);
    }
  }

  function promote() {
    let running = st.agents.filter(function (a) { return a.status === 'running'; }).length;
    while (running < st.maxcon) {
      const q = st.agents.find(function (a) { return a.status === 'queued'; });
      if (!q) break;
      q.status = 'running'; q.elapsed = 0;
      running++;
      persistAgent(q);
      pushActivity('Scheduler', 'started <b>' + q.name + '</b> — concurrency slot freed');
    }
  }

  function scanFindings() {
    st.agents.filter(function (a) { return a.status === 'running'; }).forEach(function (a) {
      if (st.findings.some(function (f) { return f.agentId === a.id; })) return;
      const cost = costOf(a); const frac = Math.max(.05, a.elapsed / a.est);
      const spd = a.speedHist[a.speedHist.length - 1];
      let f = null;
      if (cost > 0.12 && frac < 0.55) {
        f = { sev: 'critical', title: a.name + ': projected budget breach',
          body: 'At ' + Math.round(spd) + ' tok/s and $' + cost.toFixed(3) + ' spent (' + Math.round(frac * 100) + '% through), projected overshoot ≈ $' + (cost * (1 / frac - 1)).toFixed(2) + '. Kill now to cap the damage.',
          ev: a.lastError || ('trace · ' + a.model), agentId: a.id, fix: { type: 'kill', label: 'Kill run' } };
      } else if ((a.toolErrors.playwright || 0) >= 3) {
        f = { sev: 'warn', title: a.name + ': playwright errors clustering',
          body: a.toolErrors.playwright + ' playwright failures on one run — selector drift suspected. Restart re-baselines traces.',
          ev: a.lastError || 'playwright timeout', agentId: a.id, fix: { type: 'restart', label: 'Restart agent' } };
      } else if (a.health < 70 && a.calls > 5) {
        f = { sev: 'warn', title: a.name + ': health degraded to ' + a.health + '%',
          body: 'Tool errors eating the error budget. Top offender: ' + Object.keys(a.toolErrors).sort(function (x, y) { return a.toolErrors[y] - a.toolErrors[x]; })[0] + '.',
          ev: 'health EWMA α=.15', agentId: a.id, fix: { type: 'restart', label: 'Restart agent' } };
      } else if (spd < 12 && a.elapsed > 30) {
        f = { sev: 'info', title: a.name + ': crawling at ' + Math.round(spd) + ' tok/s',
          body: 'Sustained low throughput — provider throttling or context thrash. Switch model or trim skills.',
          ev: 'speed EWMA · 10s window', agentId: a.id, fix: { type: 'raise', label: 'Raise budget' } };
      }
      if (f) {
        f.id = 'f' + Date.now().toString(36) + (fidSeq());
        f.t = F.nowHM();
        st.findings.unshift(f);
        if (st.findings.length > 10) st.findings.pop();
        if (f.sev === 'critical') pushAlert('Copilot: ' + f.title, 'err');
      }
    });
  }
  let fid = 1;
  function fidSeq() { return fid++; }

  function tick() {
    st.tickN++;
    st.agents.forEach(stepAgent);
    promote();
    const fleetCost = st.agents.reduce(function (s, a) { return s + costOf(a); }, 0);
    st.costHist.push(fleetCost); if (st.costHist.length > 60) st.costHist.shift();
    const tin = st.agents.reduce(function (s, a) { return s + a.tokensIn; }, 0);
    const tout = st.agents.reduce(function (s, a) { return s + a.tokensOut; }, 0);
    st.histIn.push(Math.max(40, tin - st.prevIn)); st.histOut.push(Math.max(20, tout - st.prevOut));
    st.prevIn = tin; st.prevOut = tout;
    if (st.histIn.length > 60) st.histIn.shift();
    if (st.histOut.length > 60) st.histOut.shift();
    const runNow = st.agents.filter(function (a) { return a.status === 'running'; });
    const avgSpd = runNow.length ? runNow.reduce(function (s, a) { return s + a.speedHist[a.speedHist.length - 1]; }, 0) / runNow.length : 0;
    st.histSpeed.push(avgSpd); if (st.histSpeed.length > 60) st.histSpeed.shift();
    if (!(st.cap > 0 && fleetCost >= st.cap)) promote();
    if (st.tickN % 4 === 0) scanFindings();
    if (st.tickN % 8 === 0) st.agents.forEach(persistAgent);
    broadcast();
  }

  function pubAgent(a) {
    return {
      id: a.id, name: a.name, tags: a.tags, model: a.model, status: a.status,
      elapsed: Math.round(a.elapsed * 10) / 10, est: a.est,
      tokensIn: Math.round(a.tokensIn), tokensOut: Math.round(a.tokensOut),
      speed: Math.round(a.speedHist[a.speedHist.length - 1]),
      speedHist: a.speedHist.slice(-12),
      outHist: a.outHist || a.speedHist.slice(-12),
      health: Math.round(a.health), proj: a.proj,
      calls: a.calls, errs: a.toolErrors, lastError: a.lastError,
      requester: a.requester, estCost: a.estCost, estTok: a.estTok
    };
  }

  function snapshot() {
    return {
      t: 'tick',
      now: new Date().toISOString(),
      agents: st.agents.map(pubAgent),
      series: { cost: st.costHist, histIn: st.histIn, histOut: st.histOut, histSpeed: st.histSpeed, durations: st.durations },
      activity: st.activity.slice(0, 12),
      alerts: st.alerts.slice(0, 10),
      findings: st.findings,
      decisions: st.decisions.slice(0, 8),
      approvedToday: st.approvedToday, deniedToday: st.deniedToday,
      settings: { maxcon: st.maxcon, cap: st.cap, threshold: st.threshold }
    };
  }

  const api = {
    subscribe(fn) { st.subs.add(fn); return function () { st.subs.delete(fn); }; },
    snapshot: snapshot,
    spinUp(p) {
      const name = String(p.name || '').trim();
      if (!name) return { ok: false, error: 'AF-3002', message: 'Agent name is required.' };
      const specNames = Array.isArray(p.specNames) ? p.specNames.slice(0, 5) : [];
      const skillNames = Array.isArray(p.skillNames) ? p.skillNames.slice(0, 8) : [];
      const core = String(p.prompt || '').slice(0, 24000);
      const model = MODEL_PRICE[p.model] ? p.model : 'muse-spark-1.2';
      const roleBlock = specNames.map(function (s) { return '# ROLE: ' + s + '\nAct as the ' + s + ' specialist. Follow project conventions.'; }).join('\n---\n') || '# ROLE: (none selected)';
      const skillBlock = skillNames.map(function (s) { return '## skill: ' + s; }).join('\n') || '## skills: (none selected)';
      const estTok = Math.round((roleBlock.length + skillBlock.length + core.length) / 4 + 2000);
      const price = MODEL_PRICE[model];
      const estCost = (estTok * .6 / 1e6) * price.in + (estTok * .4 / 1e6) * price.out;
      const gated = estCost > st.threshold;
      const kindMap = { 'Tester (Playwright)': 'tester', 'Researcher': 'researcher', 'Docs Writer': 'docs', 'Coder (Next.js)': 'nextjs', 'Coder (Python)': 'coder', 'Web Scraper': 'scraper', 'Security Auditor': 'security', 'Data Analyst': 'analyst' };
      const tags = specNames.map(function (s) { return kindMap[s]; }).filter(Boolean);
      if (!tags.length) tags.push('custom');
      const id = 'x' + Date.now().toString(36);
      db.prepare(`INSERT INTO agents(id,name,tags,model,status,elapsed,est,tokens_in,tokens_out,speed,health,proj,calls,errs,last_error,requester,est_cost,est_tok,created_at)
        VALUES (?,?,?,?,?,0,?,0,0,40,97,'New Business',0,'{}',NULL,?,?,?,?)`)
        .run(id, name, JSON.stringify(tags), model, gated ? 'pending_approval' : 'queued', 420 + Math.floor(rand(0, 300)), 'You', estCost, F.fmtK(estTok), new Date().toISOString());
      const row = db.prepare('SELECT * FROM agents WHERE id=?').get(id);
      const a = hydrate(row);
      st.agents.push(a);
      audit('You', gated ? 'run.submit_review' : 'run.create', name);
      pushActivity('You', gated ? 'submitted <b>' + name + '</b> for approval ($' + estCost.toFixed(2) + ' est)' : 'queued <b>' + name + '</b> on ' + model);
      broadcast();
      return { ok: true, id: id, gated: gated, estCost: estCost, estTok: F.fmtK(estTok) };
    },
    control(runId, action, actor) {
      actor = actor || 'You';
      const a = st.agents.find(function (x) { return x.id === runId; });
      if (!a) return { ok: false, error: 'AF-4044', message: 'Not found.' };
      if (action === 'kill') { a.status = 'cancelled'; a.dur = a.elapsed; audit(actor, 'run.kill', a.name); pushActivity(actor, 'killed <b>' + a.name + '</b>'); }
      else if (action === 'pause' && a.status === 'running') { a.status = 'paused'; audit(actor, 'run.pause', a.name); }
      else if (action === 'resume' && a.status === 'paused') { a.status = 'running'; audit(actor, 'run.resume', a.name); }
      else if (action === 'rerun') { a.status = 'queued'; a.elapsed = 0; a.tokensIn = 0; a.tokensOut = 0; Object.keys(a.toolErrors).forEach(function (k) { delete a.toolErrors[k]; }); a.health = 97; audit(actor, 'run.rerun', a.name); }
      else return { ok: false, error: 'AF-4009', message: 'Action not allowed in status ' + a.status };
      persistAgent(a); broadcast();
      return { ok: true };
    },
    approval(id, approve) {
      const a = st.agents.find(function (x) { return x.id === id && x.status === 'pending_approval'; });
      if (!a) return { ok: false, error: 'AF-4044', message: 'Pending run not found.' };
      if (approve) {
        a.status = 'queued'; st.approvedToday++;
        st.decisions.unshift({ t: F.nowHM(), who: 'You', txt: 'approved <b>' + a.name + '</b> ($' + Number(a.estCost).toFixed(2) + ' est)' });
        audit('You', 'approval.grant', a.name);
        toastLike(a.name + ' approved — queued', 'ok');
      } else {
        a.status = 'cancelled'; st.deniedToday++;
        st.decisions.unshift({ t: F.nowHM(), who: 'You', txt: 'denied <b>' + a.name + '</b>' });
        audit('You', 'approval.deny', a.name);
      }
      broadcast();
      return { ok: true };
    },
    findingAction(id, act) {
      const f = st.findings.find(function (x) { return x.id === id; });
      if (!f) return { ok: false, error: 'AF-4044', message: 'Finding not found.' };
      const a = st.agents.find(function (x) { return x.id === f.agentId; });
      if (act === 'fix') {
        if (f.fix.type === 'kill' && a) {
          a.status = 'cancelled'; a.dur = a.elapsed;
          const saved = costOf(a) * (1 / Math.max(.05, a.elapsed / a.est) - 1);
          audit('Copilot', 'run.kill', a.name);
          pushActivity('Copilot', 'killed <b>' + a.name + '</b> — saved ~$' + saved.toFixed(2));
        } else if (f.fix.type === 'restart' && a) {
          a.status = 'queued'; a.elapsed = 0; a.health = 97;
          Object.keys(a.toolErrors).forEach(function (k) { delete a.toolErrors[k]; });
          audit('Copilot', 'run.restart', a.name);
          pushActivity('Copilot', 'restarted <b>' + a.name + '</b>');
        } else if (f.fix.type === 'raise') {
          st.cap += 0.5; audit('Copilot', 'guardrail.raise', 'session cap → $' + st.cap.toFixed(2));
        }
        pushAlert('Copilot remediated: ' + f.title, 'warn');
      }
      st.findings = st.findings.filter(function (x) { return x.id !== id; });
      broadcast();
      return { ok: true };
    },
    injectFault() {
      const run = st.agents.filter(function (a) { return a.status === 'running'; });
      if (!run.length) return { ok: false, message: 'No running agent' };
      const a = pick(run);
      const t = pick(TOOLS);
      a.toolErrors[t] = (a.toolErrors[t] || 0) + 1;
      a.lastError = t + ': timeout after 30s (injected)';
      const te = Object.values(a.toolErrors).reduce(function (x, y) { return x + y; }, 0);
      a.health = clampH(100 - (te / Math.max(a.toolCalls, 1)) * 100);
      pushAlert('Injected fault: ' + a.name + ' — ' + t + ' timeout', 'err');
      broadcast();
      return { ok: true, agent: a.name, tool: t };
    },
    killAll() {
      const run = st.agents.filter(function (a) { return a.status === 'running'; });
      run.forEach(function (a) { a.status = 'cancelled'; a.dur = a.elapsed; audit('You', 'run.kill', a.name); });
      pushActivity('You', 'killed all ' + run.length + ' running agents');
      broadcast();
      return { ok: true, count: run.length };
    },
    setSettings(o) {
      if (o.maxcon) st.maxcon = Math.max(1, Math.min(20, o.maxcon | 0));
      if (o.cap) st.cap = Math.max(0.5, o.cap);
      if (o.threshold) st.threshold = Math.max(0.01, o.threshold);
      audit('You', 'settings.update', 'maxcon=' + st.maxcon + ' cap=$' + st.cap.toFixed(2) + ' threshold=$' + st.threshold.toFixed(2));
      broadcast();
      return { ok: true, settings: { maxcon: st.maxcon, cap: st.cap, threshold: st.threshold } };
    },
    chargeback() {
      const agg = {};
      st.agents.forEach(function (a) {
        const p = a.proj || 'Unassigned';
        agg[p] = agg[p] || { runs: 0, tin: 0, tout: 0, cost: BASE_SPENT[p] || 0 };
        agg[p].runs++; agg[p].tin += Math.round(a.tokensIn); agg[p].tout += Math.round(a.tokensOut); agg[p].cost += costOf(a);
      });
      const rows = Object.keys(agg).map(function (k) {
        const bud = PROJ_BUDGET[k] || 0.2;
        return { project: k, runs: agg[k].runs, tin: agg[k].tin, tout: agg[k].tout, cost: agg[k].cost, budget: bud, variance: bud - agg[k].cost };
      }).sort(function (a, b) { return b.cost - a.cost; });
      return { rows: rows, savings: 412 };
    },
    reportMd() {
      const fin = st.agents.filter(function (a) { return a.status !== 'cancelled'; });
      const succ = fin.filter(function (a) { return a.status === 'success'; }).length;
      const total = fin.length || 1;
      const spend = fin.reduce(function (s, a) { return s + costOf(a); }, 0);
      const sr = Math.round(succ / total * 100);
      const avgH = Math.round(fin.reduce(function (s, a) { return s + a.health; }, 0) / (fin.length || 1));
      const crit = st.findings.filter(function (f) { return f.sev === 'critical'; }).length;
      const top = fin.slice().sort(function (a, b) { return costOf(b) - costOf(a); }).slice(0, 5);
      return '# Agent Fleet — Weekly Report\n\n- Runs: ' + total + '\n- Success rate: ' + sr + '%\n- Avg fleet health: ' + avgH + '%\n- Spend: $' + spend.toFixed(2) + '\n- Caching savings: $412\n- Critical findings intercepted: ' + crit + '\n- Compliance exceptions: 0\n\n## Top agents by spend\n'
        + top.map(function (a) { return '- ' + a.name + ' — $' + costOf(a).toFixed(3) + ' (' + a.status + ', health ' + a.health + '%)'; }).join('\n') + '\n';
    },
    auditRows() {
      return db.prepare('SELECT ts,actor,action,target FROM audit ORDER BY id DESC LIMIT 60').all();
    },
    toastLike(msg, type) { toast(msg, type); }
  };

  function toast(msg, type) { /* server-side no-op; client toasts via snapshot changes */ }

  setInterval(tick, 1500);
  g.__AF_ENGINE = api;
  return api;
}

module.exports = { getEngine };
