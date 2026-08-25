'use client';
import { useState, useEffect, useMemo, useRef } from 'react';

const MODEL_PRICE = {
  'muse-spark-1.2': { label: 'muse-spark-1.2 · $1.25 / $4.25 per 1M', in: 1.25, out: 4.25, ctx: 200000, color: '#6669e8' },
  'hy3-free': { label: 'hy3-free · contributor-free', in: 0, out: 0, ctx: 200000, color: '#3fb968' },
  'gpt-4o': { label: 'gpt-4o · $2.50 / $10.00 per 1M', in: 2.5, out: 10, ctx: 128000, color: '#d3a441' },
  'claude-sonnet': { label: 'claude-sonnet-4 · $3.00 / $15.00 per 1M', in: 3, out: 15, ctx: 200000, color: '#ef6d68' }
};
const TOOLS = ['playwright', 'read_file', 'write_file', 'bash', 'http_fetch'];
const SPECIALISTS = ['Researcher','Product Marketer','System Architect','Coder (Next.js)','Coder (Python)','Tester (Playwright)','Docs Writer','Security Auditor','Data Analyst','Web Scraper','Support Triager'];
const SKILLS = ['python-expert','nextjs-14','playwright-testing','seo-audit','stealth-scraping','sql-analyst','technical-writing','deep-research','stripe-integration','tailwind-ui','docker-ops','prompt-caching'];
const MK = {
  skills: [
    { name: 'python-expert', desc: 'Idiomatic Python, typing, pytest scaffolding and dependency hygiene.', installs: '2.1k', rating: 4.8 },
    { name: 'nextjs-14', desc: 'App Router conventions, server actions, and route handler patterns.', installs: '1.8k', rating: 4.7 },
    { name: 'playwright-testing', desc: 'E2E suites with role selectors, traces on retry, flake control.', installs: '3.4k', rating: 4.9 },
    { name: 'seo-audit', desc: 'Crawls pages, checks meta/schema, scores Core Web Vitals.', installs: '640', rating: 4.4 },
    { name: 'stealth-scraping', desc: 'Rotating identities, jittered pacing and waf-aware backoff.', installs: '980', rating: 4.5 },
    { name: 'sql-analyst', desc: 'Query plans, index proposals with evidence, safe migrations.', installs: '1.1k', rating: 4.6 }
  ],
  specialists: [
    { name: 'Researcher', desc: 'Scours sources, triangulates claims, returns cited briefs.', installs: '2.7k', rating: 4.8 },
    { name: 'Product Marketer', desc: 'Positioning, launch copy variants and channel plans.', installs: '1.4k', rating: 4.6 },
    { name: 'Tester (Playwright)', desc: 'Writes exhaustive test cases and runnable e2e specs.', installs: '3.1k', rating: 4.9 },
    { name: 'System Architect', desc: 'Design docs, tradeoff tables and lightweight ADRs.', installs: '990', rating: 4.7 },
    { name: 'Security Auditor', desc: 'Threat-models flows, flags injection/secret risks by severity.', installs: '1.2k', rating: 4.6 }
  ],
  templates: [
    { name: 'Checkout Tester bundle', desc: 'Tester (Playwright) + python-expert + playwright-testing. Tuned for checkout flows.', installs: '1.9k', rating: 4.9, spec: ['Tester (Playwright)'], skill: ['python-expert', 'playwright-testing'], baseName: 'Checkout-Tester' },
    { name: 'Q3 Research brief', desc: 'Researcher + deep-research + technical-writing. Cited briefs with confidence tags.', installs: '1.1k', rating: 4.8, spec: ['Researcher'], skill: ['deep-research', 'technical-writing'], baseName: 'Q3-Brief' },
    { name: 'Launch Copy kit', desc: 'Product Marketer + technical-writing + seo-audit. Positioning plus variants.', installs: '860', rating: 4.7, spec: ['Product Marketer'], skill: ['technical-writing', 'seo-audit'], baseName: 'Launch-Copy' }
  ]
};
const MEMBERS = [
  { name: 'Subodh B.', role: 'Owner', init: 'SB' },
  { name: 'Renee Park', role: 'Admin', init: 'RP' },
  { name: 'Jae Lin', role: 'Member', init: 'JL' },
  { name: 'CI Bot', role: 'Service', init: 'CI' }
];
const CONTROLS = [
  ['SOC 2 — CC6.1 logical access', false],
  ['SOC 2 — CC7.2 anomaly monitoring', false],
  ['GDPR Art. 32 — encryption at rest', false],
['GDPR — DPA available', true],
  ['ISO 27001 — A.12 operations security', false],
  ['CCPA — deletion workflow', false],
  ['HIPAA — BAA available', true]
];

function fmtK(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n || 0));
}
function money(v) { return (v || 0) < 1 ? '$' + Number(v || 0).toFixed(4) : '$' + Number(v || 0).toFixed(2); }
function mmss(s) {
  s = Math.max(0, Math.floor(s || 0));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function healthColor(h) { return h >= 90 ? '#3fb968' : h >= 70 ? '#d3a441' : '#ef6d68'; }
function costOf(a) { const p = MODEL_PRICE[a.model] || MODEL_PRICE['muse-spark-1.2']; return (a.tokensIn / 1e6) * p.in + (a.tokensOut / 1e6) * p.out; }
function errsOf(a) { return Object.values(a.errs || {}).reduce(function (x, y) { return x + y; }, 0); }
function sparkSvg(vals, color) {
  const w = 44, h = 16;
  if (!vals || vals.length < 2) return null;
  const max = Math.max.apply(null, vals.concat([0.001]));
  const min = Math.min.apply(null, vals);
  const range = (max - min) || 1;
  const step = w / (vals.length - 1);
  const path = vals.map(function (v, i) { return (i === 0 ? 'M' : 'L') + ' ' + (i * step).toFixed(1) + ',' + (h - ((v - min) / range) * h).toFixed(1); }).join(' ');
  return <svg width={w} height={h} viewBox={'0 0 ' + w + ' ' + h}><path d={path} fill="none" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function lineChartInner(series, color, gradId) {
  const w = 460, h = 130, pad = 8;
  if (!series || series.length < 2) return '';
  const mx = Math.max.apply(null, series.concat([0.001]));
  const step = (w - pad * 2) / (series.length - 1);
  const pts = series.map(function (v, i) { return (pad + i * step).toFixed(1) + ',' + (h - pad - (v / mx) * (h - pad * 2)).toFixed(1); }).join(' ');
  const area = pad + ',' + (h - pad) + ' ' + pts + ' ' + (pad + (series.length - 1) * step) + ',' + (h - pad);
  return '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + color + '" stop-opacity=".22"/><stop offset="100%" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>'
    + [0.33, 0.66].map(function (f) { return '<line x1="' + pad + '" y1="' + (pad + f * (h - pad * 2)) + '" x2="' + (w - pad) + '" y2="' + (pad + f * (h - pad * 2)) + '" stroke="rgba(255,255,255,0.06)"/>'; }).join('')
    + '<polygon points="' + area + '" fill="url(#' + gradId + ')"/>'
    + '<polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="1.6"/>';
}
function flowInner(histIn, histOut) {
  const w = 460, h = 130, pad = 8;
  if (!histIn || histIn.length < 2) return '';
  const mx = Math.max.apply(null, histIn.concat(histOut, [1]));
  const n = histIn.length;
  const pl = function (arr) { return arr.map(function (v, i) { return (pad + (w - 2 * pad) * i / (n - 1)).toFixed(1) + ',' + (h - pad - (v / mx) * (h - 2 * pad)).toFixed(1); }).join(' '); };
  return '<defs><linearGradient id="fgi" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6669e8" stop-opacity=".2"/><stop offset="100%" stop-color="#6669e8" stop-opacity="0"/></linearGradient></defs>'
    + '<polygon points="' + pad + ',' + (h - pad) + ' ' + pl(histIn) + ' ' + (w - pad) + ',' + (h - pad) + '" fill="url(#fgi)"/>'
    + '<polyline points="' + pl(histIn) + '" fill="none" stroke="#6669e8" stroke-width="1.6"/>'
    + '<polyline points="' + pl(histOut) + '" fill="none" stroke="#d3a441" stroke-width="1.6"/>';
}
function donutSvg(counts) {
  const keys = Object.keys(counts);
  const tot = keys.reduce(function (s, k) { return s + counts[k]; }, 0) || 1;
  const C = 2 * Math.PI * 50;
  let off = 0;
  const segs = keys.map(function (mo) {
    const frac = counts[mo] / tot;
    const s = '<circle cx="70" cy="70" r="50" fill="none" stroke="' + MODEL_PRICE[mo].color + '" stroke-width="20" stroke-dasharray="' + (frac * C).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 70 70)" stroke-opacity=".9"/>';
    off += frac;
    return s;
  }).join('');
  return { svg: <svg width="140" height="140" viewBox="0 0 140 140">{segs}<text x="70" y="66" textAnchor="middle" fontFamily="Inter" fontWeight="600" fontSize="22" fill="#eeeef0">{tot}</text><text x="70" y="84" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="8" letterSpacing="2" fill="#5c5c64">RUNS</text></svg>, keys, counts };
}
function promptLinesFor(a) {
  const TAGSEL = {
    tester: { spec: ['Tester (Playwright)'], skill: ['python-expert', 'playwright-testing'] },
    researcher: { spec: ['Researcher'], skill: ['deep-research'] },
    docs: { spec: ['Docs Writer'], skill: ['technical-writing'] },
    nextjs: { spec: ['Coder (Next.js)'], skill: ['nextjs-14'] },
    coder: { spec: ['Coder (Python)'], skill: ['python-expert'] },
    scraper: { spec: ['Web Scraper'], skill: ['stealth-scraping'] },
    security: { spec: ['Security Auditor'], skill: ['nextjs-14'] },
    analyst: { spec: ['Data Analyst'], skill: ['sql-analyst'] }
  };
  const sel = TAGSEL[a.tags[0]] || { spec: [a.tags[0]], skill: [] };
  return [
    'Task: act as ' + (sel.spec.join(', ') || 'generalist'),
    'Skill layer: ' + (sel.skill.join(', ') || 'none'),
    'Guardrails: $0.50 budget · 400k token cap',
    'Model: ' + a.model
  ];
}
function slaTarget(a) {
  const m = { tester: 95, researcher: 93, coder: 92, docs: 97, scraper: 85, analyst: 90, nextjs: 92 };
  return m[a.tags[0]] !== undefined ? m[a.tags[0]] : 90;
}
function sSpark(vals, color, w, h) {
  w = w || 44; h = h || 16;
  if (!vals || vals.length < 2) return '';
  const max = Math.max.apply(null, vals.concat([0.001]));
  const min = Math.min.apply(null, vals);
  const range = (max - min) || 1;
  const step = w / (vals.length - 1);
  const path = vals.map(function (v, i) { return (i === 0 ? 'M' : 'L') + ' ' + (i * step).toFixed(1) + ',' + (h - ((v - min) / range) * (h - 2)).toFixed(1); }).join(' ');
  return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '"><path d="' + path + '" fill="none" stroke="' + color + '" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function sLine(series, color, gid, w, h, projInfo) {
  w = w || 460; h = h || 130;
  const pad = 8;
  if (!series || series.length < 2) return '<div style="color:var(--text-3);font-size:12px;padding:30px;text-align:center">collecting telemetry…</div>';
  const max = Math.max.apply(null, series.concat([0.001]));
  const step = (w - pad * 2) / (series.length - 1);
  const pts = series.map(function (v, i) { return (pad + i * step).toFixed(1) + ',' + (h - pad - (v / max) * (h - pad * 2)).toFixed(1); }).join(' ');
  const area = pad + ',' + (h - pad) + ' ' + pts + ' ' + (pad + (series.length - 1) * step) + ',' + (h - pad);
  let extra = '';
  if (projInfo) {
    extra = '<line x1="' + projInfo.x1 + '" y1="' + projInfo.y1 + '" x2="' + (w - 4) + '" y2="' + projInfo.y2 + '" stroke="#d3a441" stroke-width="1.4" stroke-dasharray="5 4"/>';
  }
  return '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + color + '" stop-opacity=".22"/><stop offset="100%" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>'
    + [0.33, 0.66].map(function (f) { return '<line x1="' + pad + '" y1="' + (pad + f * (h - pad * 2)) + '" x2="' + (w - pad) + '" y2="' + (pad + f * (h - pad * 2)) + '" stroke="rgba(255,255,255,0.06)"/>'; }).join('')
    + '<polygon points="' + area + '" fill="url(#' + gid + ')"/>'
    + '<polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="1.6"/>' + extra;
}
function statusBadge(st) { return '<span class="stbadge ' + st + '">' + st + '</span>'; }
function hKpis(st) {
  const run = st.agents.filter(function (a) { return a.status === 'running'; });
  const avgTime = run.length ? run.reduce(function (s, a) { return s + a.elapsed; }, 0) / run.length : 0;
  const avgIn = st.agents.length ? st.agents.reduce(function (s, a) { return s + a.tokensIn; }, 0) / st.agents.length : 0;
  const avgOut = st.agents.length ? st.agents.reduce(function (s, a) { return s + a.tokensOut; }, 0) / st.agents.length : 0;
  const avgHealth = st.agents.length ? Math.round(st.agents.reduce(function (s, a) { return s + a.health; }, 0) / st.agents.length) : 0;
  const spend = st.agents.reduce(function (s, a) { return s + costOf(a); }, 0);
  let tt = 0, te = 0;
  st.agents.forEach(function (a) { tt += a.calls; te += errsOf(a); });
  const errRate = tt ? te / tt * 100 : 0;
  const mc = {}; run.forEach(function (a) { mc[a.model] = (mc[a.model] || 0) + 1; });
  const msub = Object.keys(mc).map(function (k) { return mc[k] + '× ' + k.split('-')[0]; }).join(' · ') || '—';
  return [['Models running', run.length, '', msub], ['Avg. time', mmss(avgTime), '', 'live fleet'],
    ['Avg. tokens', fmtK(avgIn) + ' / ' + fmtK(avgOut), '', 'in / out'],
    ['Fleet health', avgHealth + '%', '', avgHealth >= 90 ? 'nominal' : 'degraded'],
    ['Total cost', '$' + spend.toFixed(2), '', 'of $' + Number(st.settings.cap).toFixed(2) + ' cap'],
    ['Error rate', errRate.toFixed(1) + '%', '', te + ' / ' + tt + ' calls']]
    .map(function (r) { return '<div class="metric"><div class="metric-label">' + r[0] + '</div><div class="metric-value">' + r[1] + '<small>' + r[2] + '</small></div><div class="metric-delta">' + r[3] + '</div></div>'; }).join('');
}
function hFleetTable(st) {
  const run = st.agents.filter(function (a) { return a.status === 'running'; }).length;
  const rows = st.agents.map(function (a) {
    const pct = Math.min(100, (a.elapsed / a.est) * 100);
    const te = errsOf(a);
    return '<tr data-openrun="' + a.id + '">'
      + '<td><div class="cell-agent"><b>' + esc2(a.name) + '</b><div class="tags">' + a.tags.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('') + '</div></div></td>'
      + '<td><span class="status ' + a.status + '"><i></i>' + a.status + '</span></td>'
      + '<td><span class="row-model">' + a.model + '</span></td>'
      + '<td><div class="cell-time"><span class="mono-num">' + mmss(a.elapsed) + ' / ' + mmss(a.est) + '</span><div class="bar"><i style="width:' + pct + '%"></i></div></div></td>'
      + '<td><div class="spark-cell">' + sSpark(a.outHist || a.speedHist, '#9a9aa2') + '<span class="mono-num">' + fmtK(a.tokensIn) + '→' + fmtK(a.tokensOut) + '</span></div></td>'
      + '<td><span class="mono-num">' + Math.round(a.speed) + ' tok/s</span></td>'
      + '<td><div class="health-cell"><div class="health-track"><i style="width:' + a.health + '%;background:' + healthColor(a.health) + '"></i></div><span class="mono-num" style="color:' + healthColor(a.health) + '">' + a.health + '%</span></div></td>'
      + '<td><span class="mono-num">$' + costOf(a).toFixed(3) + '</span></td>'
      + '<td><span class="err-count ' + (te ? 'has' : 'none') + '">' + (te || '—') + '</span></td></tr>';
  }).join('');
  return '<table><thead><tr><th>Agent</th><th>Status</th><th>Model</th><th>Time</th><th>Tokens</th><th>Speed</th><th>Health</th><th>Cost</th><th>Errors</th></tr></thead><tbody>' + rows + '</tbody></table>';
}
function esc2(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function hDashboardAnalytics(st) {
  const cost = st.series.cost;
  const lastC = cost[cost.length - 1] || 0;
  const totals = {};
  TOOLS.forEach(function (t) { totals[t] = st.agents.reduce(function (s, a) { return s + (a.errs[t] || 0); }, 0); });
  const mxE = Math.max.apply(null, Object.values(totals).concat([1]));
  const runA = st.agents.filter(function (a) { return a.status === 'running'; });
  const prog = runA.length ? Math.min(.95, runA.reduce(function (s, a) { return s + Math.min(.95, a.elapsed / a.est); }, 0) / runA.length) : .7;
  const projEnd = Math.max(lastC, lastC / Math.max(prog, .3));
  const costSvg = sLine(cost, '#6669e8', 'cg', 460, 140, {
    x1: (8 + (cost.length - 1) * ((460 - 16) / Math.max(cost.length - 1, 1))).toFixed(1),
    y1: (140 - 8 - (lastC / Math.max.apply(null, cost.concat([.01]))) * (140 - 16)).toFixed(1),
    y2: Math.max(8, 140 - 8 - (projEnd / Math.max.apply(null, cost.concat([.01]))) * (140 - 16)).toFixed(1)
  });
  const spdSvg = sLine(st.series.histSpeed, '#3fb968', 'sg', 460, 120);
  let heat = '<div class="heat-mini" style="grid-template-columns:110px repeat(' + TOOLS.length + ',1fr)">';
  heat += '<div class="hm hlab" style="justify-content:flex-start;font-size:9px;color:var(--text-3)">AGENT</div>' + TOOLS.map(function (t) { return '<div class="hm hlab" style="justify-content:center;font-size:8.5px;color:var(--text-3)">' + t.toUpperCase() + '</div>'; }).join('');
  const rowsH = st.agents.filter(function (a) { return a.status !== 'queued' && a.status !== 'cancelled'; }).slice(0, 8);
  let hm = 1;
  rowsH.forEach(function (a) { TOOLS.forEach(function (t) { hm = Math.max(hm, a.errs[t] || 0); }); });
  rowsH.forEach(function (a) {
    heat += '<div class="hm hlab" style="justify-content:flex-start">' + esc2(a.name.split('-')[0]) + '</div>';
    TOOLS.forEach(function (t) {
      const v = a.errs[t] || 0; const al = v ? (.15 + .75 * (v / hm)) : 0;
      heat += '<div class="hm" style="background:' + (v ? 'rgba(239,109,104,' + al.toFixed(2) + ')' : 'rgba(255,255,255,0.03)') + ';color:' + (al > .5 ? '#fff' : v ? 'var(--danger)' : 'var(--text-3)') + '">' + (v || '·') + '</div>';
    });
  });
  heat += '</div>';
  const bks = [0, 0, 0, 0, 0];
  st.series.durations.forEach(function (d) { if (d < 300) bks[0]++; else if (d < 600) bks[1]++; else if (d < 900) bks[2]++; else if (d < 1200) bks[3]++; else bks[4]++; });
  const mxB = Math.max.apply(null, bks.concat([1]));
  const hist = '<div class="hist-wrap">' + bks.map(function (c) { return '<div class="hist-col"><b class="mono-num" style="color:' + (c ? 'var(--text)' : 'var(--text-3)') + '">' + c + '</b><i style="height:' + Math.max(2, c / mxB * 100) + '%;background:' + (c === mxB ? '#6669e8' : '#3a3a52') + '"></i></div>'; }).join('') + '</div>'
    + '<div class="hist-lab"><span>&lt;5m</span><span>5–10m</span><span>10–15m</span><span>15–20m</span><span>&gt;20m</span></div>';
  const cQ = st.agents.filter(function (a) { return a.status === 'queued'; }).length;
  const cR = st.agents.filter(function (a) { return a.status === 'running'; }).length;
  const cS = st.agents.filter(function (a) { return a.status === 'success'; }).length;
  const cF = st.agents.filter(function (a) { return a.status === 'failed'; }).length;
  const totF = cQ + cR + cS + cF || 1;
  const stages = [['Queued', cQ, '#5c5c64'], ['Running', cR, '#6669e8'], ['Succeeded', cS, '#3fb968'], ['Failed', cF, '#ef6d68']];
  const funnel = stages.map(function (s) {
    return '<div class="funnel-stage"><div class="fr"><span>' + s[0] + '</span><span>' + s[1] + '</span></div><div class="funnel-track"><div class="funnel-fill" style="width:' + Math.max(3, s[1] / totF * 100) + '%;background:' + s[2] + '"></div></div></div>';
  }).join('');
  const doneN = cS + cF;
  let ctx = '';
  let avg = 0; let cn = 0;
  runA.forEach(function (a) {
    const m = MODEL_PRICE[a.model];
    const pct = Math.min(100, (a.tokensIn / m.ctx) * 100);
    avg += pct; cn++;
    ctx += '<div class="ctx-row"><span class="nm">' + esc2(a.name) + '</span><span class="ctx-track"><span class="ctx-fill" style="width:' + pct.toFixed(1) + '%;background:' + (pct > 80 ? '#ef6d68' : pct > 50 ? '#d3a441' : '#6669e8') + '"></span><span class="ctx-mark"></span></span><span style="width:34px;text-align:right">' + pct.toFixed(0) + '%</span></div>';
  });
  avg = cn ? avg / cn : 0;
  const fastest = st.agents.slice().sort(function (a, b) { return b.speed - a.speed; })[0];
  const cheapest = st.agents.slice().sort(function (a, b) { return costOf(a) - costOf(b); })[0];
  const healthiest = st.agents.slice().sort(function (a, b) { return b.health - a.health; })[0];
  return '<div class="charts-grid">'
    + '<div class="panel"><div class="panel-head"><h4>Cost burn — cumulative + forecast</h4><span>$' + lastC.toFixed(3) + ' · proj $' + projEnd.toFixed(2) + '</span></div><svg viewBox="0 0 460 140" width="100%" height="140" preserveAspectRatio="none">' + costSvg + '</svg></div>'
    + '<div class="panel"><div class="panel-head"><h4>Errors by tool</h4><span>this session</span></div><div class="bar-list">' + TOOLS.map(function (t) { return '<div class="bar-list-row"><div class="bar-list-label">' + t + '</div><div class="bar-list-track"><div class="bar-list-fill" style="width:' + (totals[t] / mxE * 100) + '%;background:' + (totals[t] ? 'var(--danger)' : 'var(--border)') + '"></div></div><div class="bar-list-val">' + totals[t] + '</div></div>'; }).join('') + '</div></div>'
    + '</div>'
    + '<div class="charts-grid" style="margin-top:14px">'
    + '<div class="panel"><div class="panel-head"><h4>Throughput — fleet avg</h4><span>' + Math.round(st.series.histSpeed[st.series.histSpeed.length - 1] || 0) + ' tok/s</span></div><svg viewBox="0 0 460 120" width="100%" height="120" preserveAspectRatio="none">' + spdSvg + '</svg></div>'
    + '<div class="panel"><div class="panel-head"><h4>Error heatmap — agent × tool</h4><span>session totals</span></div>' + heat + '</div>'
    + '</div>'
    + '<div class="charts-grid three" style="margin-top:14px">'
    + '<div class="panel"><div class="panel-head"><h4>Duration distribution</h4><span>' + st.series.durations.length + ' finished runs</span></div>' + hist + '</div>'
    + '<div class="panel"><div class="panel-head"><h4>Fleet funnel</h4><span>' + (doneN ? 'success rate ' + Math.round(cS / doneN * 100) + '%' : 'no completions yet') + '</span></div>' + funnel + '</div>'
    + '<div class="panel"><div class="panel-head"><h4>Context pressure</h4><span>fleet avg ' + avg.toFixed(0) + '% · ▏80%</span></div>' + ctx + '</div>'
    + '</div>';
}

const NAV = [
  { section: 'Observe' },
  { page: 'dashboard', label: 'Dashboard', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="1.5" y="8.5" width="3" height="6" /><rect x="6.5" y="4.5" width="3" height="10" /><rect x="11.5" y="1.5" width="3" height="13" /></svg> },
  { page: 'runs', label: 'Runs & compare', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2 4h12M2 8h12M2 12h8" /></svg> },
  { page: 'insights', label: 'Insights', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M1.5 11.5l3.5-4 3 2.5 3.5-5 3 3" /></svg> },
  { page: 'copilot', label: 'Fleet Copilot', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 1.5l1.4 3.6L13 6.5l-3.6 1.4L8 11.5 6.6 7.9 3 6.5l3.6-1.4z" /><path d="M12.5 11l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></svg>, badge: true },
  { page: 'slas', label: 'SLAs & budgets', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="2.5" /></svg> },
  { section: 'Build' },
  { page: 'factory', label: 'Agent Factory', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2 13.5V9l4-4 3 3-4 4H2z" /><path d="M9 6l3-3 3 3-3 3" /></svg> },
  { page: 'marketplace', label: 'Library · Marketplace', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="1.5" y="4.5" width="13" height="9.5" rx="1" /><path d="M1.5 7.5h13M5 4.5V2.5M11 4.5V2.5" /></svg> },
  { page: 'schedules', label: 'Schedules', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8.5" r="6" /><path d="M8 5v3.5l2.5 1.5" /></svg> },
  { section: 'Governance' },
  { page: 'approvals', label: 'Approvals', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2 8.5l3.5 3.5L14 3.5" /></svg>, badge: 'approvals' },
  { page: 'chargeback', label: 'Chargeback & budgets', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="1.5" y="3.5" width="13" height="9" rx="1" /><path d="M1.5 6.5h13M4.5 10.5h3" /></svg> },
  { page: 'compliance', label: 'Compliance & audit', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 1.5l5 2v4c0 3.5-2.2 5.8-5 7-2.8-1.2-5-3.5-5-7v-4z" /><path d="M5.8 8l1.6 1.6L10.5 6.5" /></svg> },
  { section: 'Organization' },
  { page: 'team', label: 'Team & activity', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="5.5" cy="5.5" r="2.2" /><circle cx="11" cy="6.5" r="1.8" /><path d="M1.6 13.2c.4-2.3 2-3.6 3.9-3.6s3.5 1.3 3.9 3.6M9.7 9.9c1.6.1 2.9 1.2 3.2 3" /></svg> }
];
const AUTO_REFRESH = ['dashboard', 'runs', 'insights', 'copilot', 'slas', 'approvals', 'chargeback', 'compliance', 'team', 'marketplace', 'schedules'];

export default function FleetApp() {
  const stRef = useRef({
    agents: [], series: { cost: [], histIn: [], histOut: [], histSpeed: [], durations: [] },
    activity: [], alerts: [], findings: [], decisions: [],
    approvedToday: 2, deniedToday: 1, settings: { maxcon: 5, cap: 25, threshold: 0.35 },
    selectedRuns: [], mkTab: 'skills', schedulesPaused: {}, residency: 'us-east-1',
    auditRows: [], live: false, lastSnapAt: null
  });
  const [, setForce] = useState(0);
  const rerender = function () { setForce(function (x) { return x + 1; }); };
  const [view, setView] = useState('dashboard');
  const viewRef = useRef('dashboard');
  const [live, setLive] = useState(false);
  const [drawerId, setDrawerId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState('guardrails');
  const [palOpen, setPalOpen] = useState(false);
  const [palQ, setPalQ] = useState('');
  const [confirmKill, setConfirmKill] = useState(null);
  const [toasts, setToasts] = useState([]);
  const toastSeq = useRef(1);
  const [snap, setSnap] = useState(null);
  useEffect(function () {
    fetch('/api/state').then(function (r) { return r.json(); }).then(function (j) {
      Object.assign(stRef.current, j, { live: true });
      rerender();
    }).catch(function () {});
  }, []);
  const agents = stRef.current.agents;
  const running = agents.filter(function (a) { return a.status === 'running'; });
  const series = stRef.current.series;
  const [report, setReport] = useState(null);
  const [auditRows, setAuditRows] = useState([]);
  const [chainOk, setChainOk] = useState(false);
  const [residency, setResidency] = useState('us-east-1');
  const [concLocal, setConcLocal] = useState(5);
  const [capLocal, setCapLocal] = useState('$25.00');
  const [thrLocal, setThrLocal] = useState('$0.35');
  const [fName, setFName] = useState('Checkout-Tester-02');
  const [fPrompt, setFPrompt] = useState('Write unit + e2e tests for /app/checkout. Cover the discount-code edge case and flag any flaky selectors.');
  const [fModel, setFModel] = useState('muse-spark-1.2');
  const [selSpecialists, setSelSpecialists] = useState(['Tester (Playwright)']);
  const [selSkills, setSelSkills] = useState(['python-expert', 'playwright-testing']);
  const [mkTab, setMkTabState] = useState('skills');
  const factoryDirty = useRef(true);

  function pushToast(msg, type, code) {
    const id = Math.random().toString(36).slice(2);
    setToasts(function (t) { return t.concat([{ id: id, msg: msg, type: type || '', code: code }]); });
    setTimeout(function () { setToasts(function (t) { return t.filter(function (x) { return x.id !== id; }); }); }, 4200);
  }
  async function api(path, body) {
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      return await r.json();
    } catch (e) { return { ok: false, message: 'network error' }; }
  }
  function goPage(p) {
    viewRef.current = p; setView(p);
    if (p === 'compliance') {
      fetch('/api/audit').then(function (r) { return r.json(); }).then(function (j) {
        stRef.current.auditRows = j.rows || [];
        const elp = document.getElementById('page-compliance');
        if (elp && viewRef.current === 'compliance') elp.innerHTML = hCompliance(stRef.current, residency, chainOk);
      }).catch(function () {});
    }
    setTimeout(repaint, 30);
  }
  function repaint() {
    const st = stRef.current;
    const v = viewRef.current;
    const map = {
      dashboard: function () { return '<div class="metrics-bar">' + hKpis(st) + '</div>' + analyticsBlock(st); },
      runs: function () { return hRuns(st); },
      insights: function () { return hInsights(st); },
      copilot: function () { return hCopilot(st); },
      slas: function () { return hSlas(st); },
      approvals: function () { return hApprovals(st); },
      chargeback: function () { return hChargeback(st); },
      compliance: function () { return hCompliance(st, residency, chainOk); },
      team: function () { return hTeam(st); },
      schedules: function () { return hSchedules(st); },
      marketplace: function () { return hMarketplace(st.mkTab); }
    };
    const elp = document.getElementById('page-' + v);
    if (elp && AUTO_REFRESH.indexOf(v) > -1 && map[v]) {
      elp.innerHTML = '<div class="content-inner">' + map[v]() + '</div>';
    }
    const badge = document.getElementById('navApprovalBadge');
    const pend = st.agents.filter(function (a) { return a.status === 'pending_approval'; }).length;
    if (badge) badge.textContent = String(pend);
    const cb = document.getElementById('navCopilotBadge');
    if (cb) cb.textContent = String(st.findings.length);
    const rb = document.getElementById('navRunBadge');
    if (rb) rb.textContent = String(st.agents.filter(function (a) { return a.status === 'running'; }).length);
  }
  useEffect(function () {
    const es = new EventSource('/api/stream');
    es.onmessage = function (e) {
      try {
        const m = JSON.parse(e.data);
        if (m.snap) {
          Object.assign(stRef.current, m.snap, { live: true, lastSnapAt: new Date() });
          setLive(true);
          repaint();
        }
      } catch (err) {}
    };
    es.onerror = function () { setLive(false); };
    return function () { es.close(); };
  }, []);
  useEffect(function () { repaint(); }, [view]);

  async function doAction(kind, extra) {
    const r = await api('/api/action', Object.assign({ kind: kind }, extra || {}));
    if (!r.ok && r.message) pushToast(r.message, 'err', r.error);
    return r;
  }
  function askKill(a) { setConfirmKill({ name: a.name, id: a.id }); }
  async function spinUp() {
    const body = { name: fName, prompt: fPrompt, model: fModel, specNames: selSpecialists, skillNames: selSkills };
    const r = await api('/api/agents', body);
    if (!r.ok) { pushToast(r.message || 'Could not create agent', 'err', r.error); return; }
    if (r.gated) { pushToast(name2(body.name) + ' sent for approval — est $' + Number(r.estCost).toFixed(2), 'warn', 'GOV-APR'); goPage('approvals'); }
    else { pushToast(name2(body.name) + ' queued — scheduler will assign a slot', 'ok'); goPage('dashboard'); }
  }
  function name2(s) { return s; }
  function openReport() {
    fetch('/api/report').then(function (r) { return r.json(); }).then(function (j) {
      j.snapKpis = true;
      setReport(j);
      setTimeout(function () { const b = document.getElementById('repBody'); if (b) b.scrollTop = 0; }, 30);
    }).catch(function () { pushToast('Could not generate report', 'err'); });
  }

function hPageHeader(title, sub, rightHtml) {
  return '<div class="page-header"><div class="ph-left"><h1>' + title + '</h1><p>' + sub + '</p></div><div class="ph-right">' + (rightHtml || '') + '</div></div>';
}
function analyticsBlock(st) {
  return '<div class="sec-head"><h2>Fleet analytics</h2><span class="meta">session window · 60 ticks · live via SSE</span></div>' + hDashboardAnalytics(st);
}
function hDashboard(st) {
  const run = st.agents.filter(function (a) { return a.status === 'running'; }).length;
  return hPageHeader('Fleet dashboard', 'Time, tokens, speed and health for every agent running right now — streamed over SSE.',
      '<div class="search-fake" data-act="palopen">Search or jump to… <kbd>⌘K</kbd></div><button class="btn primary" data-act="goto" data-page="factory">Run agent</button><button class="btn danger sm" data-act="inject">Inject fault</button>')
    + '<div class="content"><div class="metrics-bar">' + hKpis(st) + '</div>'
    + '<div class="sec-head"><h2>Live agents</h2><span class="meta">' + run + ' running · ' + st.agents.length + ' total</span></div>'
    + '<div class="table-wrap">' + hFleetTable(st) + '</div>'
    + analyticsBlock(st)
    + '<div class="leaderboard-inline">' + hLeaderboard(st) + '</div>'
    + '<div class="callout">◆ <span><b>tester + playwright-testing</b> is producing 22% fewer tool errors than tester alone this session (n=34).</span></div>'
    + '</div>';
}
function hLeaderboard(st) {
  const fastest = st.agents.slice().sort(function (a, b) { return b.speed - a.speed; })[0] || { name: '—', speed: 0 };
  const cheapest = st.agents.slice().sort(function (a, b) { return costOf(a) - costOf(b); })[0] || { name: '—' };
  const healthiest = st.agents.slice().sort(function (a, b) { return b.health - a.health; })[0] || { name: '—', health: 0 };
  return [['Fastest', fastest.name, Math.round(fastest.speed) + ' tok/s'], ['Cheapest', cheapest.name, '$' + costOf(cheapest).toFixed(3)], ['Healthiest', healthiest.name, healthiest.health + '%']]
    .map(function (i) { return '<div class="lb-cell"><div class="l">' + i[0] + '</div><div class="v">' + esc2(i[1]) + ' <small>' + i[2] + '</small></div></div>'; }).join('');
}
function hRuns(st) {
  const rows = st.agents.map(function (a) {
    const sel = st.selectedRuns.indexOf(a.id) > -1;
    return '<tr' + (sel ? ' class="selected"' : '') + '><td style="width:30px"><span class="runsel" data-runsel="' + a.id + '" style="cursor:pointer;font-size:15px;color:' + (sel ? 'var(--accent)' : 'var(--text-3)') + '">' + (sel ? '◉' : '○') + '</span></td>'
      + '<td><div class="cell-agent"><b>' + esc2(a.name) + '</b><div class="tags">' + a.tags.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('') + '</div></div></td>'
      + '<td><span class="status ' + a.status + '"><i></i>' + a.status + '</span></td>'
      + '<td><span class="row-model">' + a.model + '</span></td>'
      + '<td><span class="mono-num">' + mmss(a.elapsed) + '</span></td>'
      + '<td><span class="mono-num">$' + costOf(a).toFixed(3) + '</span></td>'
      + '<td><span class="mono-num" style="color:' + healthColor(a.health) + '">' + a.health + '%</span></td></tr>';
  }).join('');
  let cmp = '';
  if (st.selectedRuns.length === 2) {
    const a = st.agents.find(function (x) { return x.id === st.selectedRuns[0]; });
    const b = st.agents.find(function (x) { return x.id === st.selectedRuns[1]; });
    const la = promptLinesFor(a), lb = promptLinesFor(b);
    cmp = '<div class="sec-head"><h2>Comparison</h2><span class="meta">' + esc2(a.name) + ' vs ' + esc2(b.name) + '</span></div>'
      + '<div class="compare-grid"><div class="h"></div><div class="h">' + esc2(a.name) + '</div><div class="h">' + esc2(b.name) + '</div></div>'.replace('</div></div>', '')
      + [['Model', a.model, b.model], ['Duration', mmss(a.elapsed), mmss(b.elapsed)], ['Cost', '$' + costOf(a).toFixed(3), '$' + costOf(b).toFixed(3)], ['Speed', a.speed + ' tok/s', b.speed + ' tok/s'], ['Health', a.health + '%', b.health + '%']]
        .map(function (r) { return '<div class="metric-name">' + r[0] + '</div><div>' + r[1] + '</div><div>' + r[2] + '</div>'; }).join('') + '</div>'
      + '<div class="diff-cols"><div class="diff-box">' + la.map(function (l) { return '<div class="diff-line ' + (lb.indexOf(l) > -1 ? '' : 'rm') + '">' + (lb.indexOf(l) > -1 ? '&nbsp;&nbsp;' : '− ') + esc2(l) + '</div>'; }).join('') + '</div>'
      + '<div class="diff-box">' + lb.map(function (l) { return '<div class="diff-line ' + (la.indexOf(l) > -1 ? '' : 'add') + '">' + (la.indexOf(l) > -1 ? '&nbsp;&nbsp;' : '+ ') + esc2(l) + '</div>'; }).join('') + '</div></div>';
  }
  return hPageHeader('Runs & compare', 'Select any two runs to diff cost, speed, health and the core prompt side by side.',
      '<div class="search-fake" data-act="palopen">Search runs… <kbd>⌘K</kbd></div><button class="btn sm" data-act="csv">Export CSV</button>')
    + '<div class="content"><div class="table-wrap"><table><thead><tr><th style="width:30px"></th><th>Agent</th><th>Status</th><th>Model</th><th>Duration</th><th>Cost</th><th>Health</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + cmp + '</div>';
}
function hInsights(st) {
  const counts = {};
  st.agents.forEach(function (a) { if (a.status !== 'cancelled') counts[a.model] = (counts[a.model] || 0) + 1; });
  const keys = Object.keys(counts);
  const tot = keys.reduce(function (s, k) { return s + counts[k]; }, 0) || 1;
  const C = 2 * Math.PI * 50;
  const segs = keys.map(function (mo) {
    return '<circle cx="70" cy="70" r="50" fill="none" stroke="' + MODEL_PRICE[mo].color + '" stroke-width="20" stroke-dasharray="' + ((counts[mo] / tot) * C).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 70 70)" stroke-opacity=".9"/>';
  }).join('');
  const leg = keys.map(function (mo) {
    return '<div class="lrow"><span style="display:flex;align-items:center;gap:8px;font-size:12px"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:' + MODEL_PRICE[mo].color + '"></i>' + mo + '</span><span class="mono-num" style="color:var(--text-3)">' + counts[mo] + '</span></div>';
  }).join('');
  const flow = flowInner(st.series.histIn, st.series.histOut);
  const alerts = st.alerts.map(function (a) {
    return '<div class="activity-row ' + a.type + '"><div class="activity-time">' + a.t + '</div><div class="activity-text">' + esc2(a.msg) + '</div></div>';
  }).join('');
  const act = st.agents.filter(function (a) { return a.status !== 'cancelled'; });
  const top = function (arr, lbl) { return arr.slice(0, 3).map(function (a, i) { return '<div class="lrow"><span><span class="rk">#' + (i + 1) + '</span>' + esc2(a.name) + '</span><span class="num mono-num">' + lbl(a) + '</span></div>'; }).join(''); };
  return hPageHeader('Insights', 'Where tokens go, how models split, who leads the fleet — and everything that went wrong.')
    + '<div class="content"><div class="charts-grid">'
    + '<div class="panel"><div class="panel-head"><h4>Token flow — in vs out</h4><span>per tick</span></div><svg viewBox="0 0 460 130" width="100%" height="130" preserveAspectRatio="none">' + flow + '</svg></div>'
    + '<div class="panel"><div class="panel-head"><h4>Model mix</h4><span>all runs</span></div><div style="display:flex;align-items:center;gap:20px;justify-content:center;"><div><svg width="140" height="140" viewBox="0 0 140 140">' + segs + '<text x="70" y="66" text-anchor="middle" font-family="Inter" font-weight="600" font-size="22" fill="#eeeef0">' + tot + '</text><text x="70" y="84" text-anchor="middle" font-family="IBM Plex Mono" font-size="8" letter-spacing="2" fill="#5c5c64">RUNS</text></svg></div><div style="flex:1">' + leg + '</div></div></div>'
    + '</div>'
    + '<div class="sec-head"><h2>Leaderboards</h2></div><div class="leaderboard-inline" style="margin-top:0">'
    + '<div class="lb-cell"><div class="l">Fastest</div><div class="v">' + (top(act.slice().sort(function (a, b) { return b.speed - a.speed; }), function (a) { return a.speed + ' tok/s'; }) || '') + '</div></div>'.replace('<div class="lrow">', '<div class="lrow">')
    + '</div>'
    + '<div class="sec-head"><h2>Alerts & guardrail events</h2></div><div class="panel" style="padding:6px 18px"><div class="activity-list">' + (alerts || '<div class="activity-row muted">No alerts yet.</div>') + '</div></div>'
    + '<div class="callout">◆ <span><b>Combo insight:</b> adding <b>python-expert</b> to tester compositions cuts fixture failures by 11% (n=21).</span></div>'
    + '</div>';
}
function hCopilot(st) {
  const crit = st.findings.filter(function (f) { return f.sev === 'critical'; }).length;
  const cards = st.findings.length ? st.findings.map(function (f) {
    return '<div class="find-card ' + (f.sev === 'critical' ? 'sev-critical' : f.sev === 'warn' ? 'sev-warn' : 'sev-info') + '">'
      + '<div class="find-head"><span class="sev">' + f.sev.toUpperCase() + '</span><span class="find-t">' + f.t + '</span></div>'
      + '<div class="find-title">' + esc2(f.title) + '</div><div class="find-body">' + esc2(f.body) + '</div><div class="find-ev">' + esc2(f.ev) + '</div>'
      + '<div class="find-actions"><button class="btn primary sm" data-fix="' + f.id + '">' + f.fix.label + '</button>'
      + '<button class="btn ghost sm" data-viewag="' + f.agentId + '">View agent</button>'
      + '<button class="btn ghost sm" data-dim="' + f.id + '">Dismiss</button></div></div>';
  }).join('') : '<div style="border:1px dashed var(--border);border-radius:var(--r-md);padding:40px;text-align:center;color:var(--text-3)">Fleet is clean — detectors keep watching.</div>';
  return hPageHeader('Fleet Copilot', 'Continuous AIOps analysis — findings ranked by impact with one-click remediation.', '<span class="mono-num" style="color:var(--text-3)">scan every 9s · server-side</span>')
    + '<div class="content"><div class="metrics-bar">'
    + '<div class="metric"><div class="metric-label">Open findings</div><div class="metric-value">' + st.findings.length + '</div><div class="metric-delta">' + crit + ' critical</div></div>'
    + '<div class="metric"><div class="metric-label">Detectors</div><div class="metric-value">6</div><div class="metric-delta">budget · errors · health · speed</div></div>'
    + '<div class="metric"><div class="metric-label">Remediations</div><div class="metric-value">guardrailed</div><div class="metric-delta">same rails as humans</div></div>'
    + '</div><div class="sec-head"><h2>Findings</h2></div>' + cards + '</div>';
}
function slaTargetPub(a) {
  const m = { tester: 95, researcher: 93, coder: 92, docs: 97, scraper: 85, analyst: 90, nextjs: 92 };
  return m[a.tags[0]] !== undefined ? m[a.tags[0]] : 90;
}
function hSlas(st) {
  const rows = st.agents.map(function (a) {
    const t = slaTargetPub(a);
    let sr = a.health - (a.status === 'failed' ? 28 : 0) + (a.status === 'success' ? 4 : 0);
    sr = Math.max(5, Math.min(99, Math.round(sr)));
    const errs = errsOf(a); const calls = Math.max(1, a.calls);
    const allowed = (100 - t) / 100 * calls;
    const rem = allowed > 0 ? Math.max(0, Math.min(100, Math.round((1 - errs / allowed) * 100))) : 100;
    return { a: a, t: t, sr: sr, rem: rem };
  }).sort(function (x, y) { return x.rem - y.rem; });
  const breach = rows.filter(function (r) { return r.rem <= 10; }).length;
  const risk = rows.filter(function (r) { return r.rem > 10 && r.rem <= 35; }).length;
  const body = rows.map(function (r) {
    const col = r.rem > 50 ? '#3fb968' : r.rem > 20 ? '#d3a441' : '#ef6d68';
    return '<tr data-openrun="' + r.a.id + '"><td><div class="cell-agent"><b>' + esc2(r.a.name) + '</b><div class="tags">' + r.a.tags.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('') + '</div></div></td>'
      + '<td class="mono-num">' + r.t + '%</td><td class="mono-num" style="color:' + healthColor(r.sr) + '">' + r.sr + '%</td>'
      + '<td><div class="health-cell"><div class="health-track" style="width:80px"><i style="width:' + r.rem + '%;background:' + col + '"></i></div><span class="mono-num" style="color:' + col + '">' + r.rem + '%</span></div></td>'
      + '<td>' + (r.rem <= 25 ? '<span class="slo-burn">burning fast</span>' : '<span class="mono-num muted">nominal</span>') + '</td>'
      + '<td><span class="status ' + (r.rem <= 10 ? 'failed' : r.rem <= 25 ? 'queued' : 'running') + '"><i></i>' + (r.rem <= 10 ? 'page on-call' : r.rem <= 25 ? 'notify' : 'healthy') + '</span></td></tr>';
  }).join('');
  return hPageHeader('SLAs & error budgets', 'Success-rate targets per agent class with live burn-down — page on-call before the budget is gone.')
    + '<div class="content"><div class="metrics-bar">'
    + '<div class="metric"><div class="metric-label">SLOs tracked</div><div class="metric-value">' + rows.length + '</div></div>'
    + '<div class="metric"><div class="metric-label">Compliant</div><div class="metric-value" style="color:#3fb968">' + (rows.length - breach - risk) + '</div></div>'
    + '<div class="metric"><div class="metric-label">At risk</div><div class="metric-value" style="color:#d3a441">' + risk + '</div></div>'
    + '<div class="metric"><div class="metric-label">Breaching</div><div class="metric-value" style="color:#ef6d68">' + breach + '</div></div>'
    + '</div><div class="table-wrap"><table><thead><tr><th>Service / Agent</th><th>Target</th><th>Success rate</th><th>Error budget</th><th>Burn</th><th>Status</th></tr></thead><tbody>' + body + '</tbody></table></div>'
    + '<div class="callout">◆ <span>Error budget = allowed failures at target × tool-call volume. At <b>&lt;25% remaining</b> PagerDuty pages on-call.</span></div></div>';
}

function hApprovals(st) {
  const pend = st.agents.filter(function (a) { return a.status === 'pending_approval'; });
  const cards = pend.length ? pend.map(function (p) {
    return '<div class="ap-card"><div class="ap-main"><div class="ap-name">' + esc2(p.name)
      + '<span class="badge model" style="color:' + MODEL_PRICE[p.model].color + '">' + p.model + '</span></div>'
      + '<div class="ap-meta">requested by ' + esc2(p.requester || 'You') + ' · est ' + esc2(p.estTok) + ' tok · $' + Number(p.estCost).toFixed(3) + '</div></div>'
      + '<div class="ap-actions"><button class="btn primary sm" data-appr="' + p.id + '">Approve</button><button class="btn danger sm" data-deny="' + p.id + '">Deny</button></div></div>';
  }).join('') : '<div style="border:1px dashed var(--border);border-radius:var(--r-md);padding:40px;text-align:center;color:var(--text-3)">All clear — no runs waiting on approval.</div>';
  const dec = st.decisions.map(function (d) {
    return '<div class="activity-row"><div class="activity-time">' + d.t + '</div><div class="activity-text"><span class="who">' + esc2(d.who) + '</span> ' + d.txt + '</div></div>';
  }).join('');
  return hPageHeader('Approvals', 'Runs estimated above the policy threshold require Admin sign-off before a single token burns.', '<span class="badge" id="thrBadge">threshold $' + Number(st.settings.threshold).toFixed(2) + '</span>')
    + '<div class="content"><div class="metrics-bar">'
    + '<div class="metric"><div class="metric-label">Pending</div><div class="metric-value">' + pend.length + '</div><div class="metric-delta">awaiting Admin</div></div>'
    + '<div class="metric"><div class="metric-label">Approved today</div><div class="metric-value">' + st.approvedToday + '</div><div class="metric-delta">avg wait 4m</div></div>'
    + '<div class="metric"><div class="metric-label">Denied today</div><div class="metric-value">' + st.deniedToday + '</div><div class="metric-delta">policy enforced</div></div>'
    + '</div><div class="sec-head"><h2>Pending approvals</h2></div>' + cards
    + '<div class="callout">◆ <span>Policy: runs estimated above <b>$' + Number(st.settings.threshold).toFixed(2) + '</b> require approval — change under Settings → Guardrails.</span></div>'
    + '<div class="sec-head"><h2>Recent decisions</h2></div><div class="panel" style="padding:6px 18px"><div class="activity-list">' + dec + '</div></div></div>';
}
function hChargeback(st) {
  const BUD = { 'Acme Corp': 1.20, 'Internal R&D': 0.80, 'Globex Ltd': 0.60, 'Platform': 0.40, 'New Business': 0.25, 'Unassigned': 0.20 };
  const BASE = { 'Acme Corp': 0.42, 'Internal R&D': 0.31, 'Globex Ltd': 0.22, 'Platform': 0.15 };
  const agg = {};
  st.agents.forEach(function (a) {
    const p = a.proj || 'Unassigned';
    agg[p] = agg[p] || { runs: 0, tin: 0, tout: 0, cost: BASE[p] || 0 };
    agg[p].runs++; agg[p].tin += Math.round(a.tokensIn); agg[p].tout += Math.round(a.tokensOut); agg[p].cost += costOf(a);
  });
  const keys = Object.keys(agg).sort(function (a, b) { return agg[b].cost - agg[a].cost; });
  const totalSpend = keys.reduce(function (s, k) { return s + agg[k].cost; }, 0);
  const totalBudget = keys.reduce(function (s, k) { return s + (BUD[k] || 0.2); }, 0);
  const mx = Math.max.apply(null, keys.map(function (k) { return agg[k].cost; }).concat([.001]));
  const bars = keys.map(function (k) {
    const g = agg[k], bud = BUD[k] || 0.2;
    const over = g.cost > bud;
    return '<div class="bar-list-row"><div class="bar-list-label">' + esc2(k) + '</div><div class="bar-list-track"><div class="bar-list-fill" style="width:' + Math.min(100, g.cost / bud * 100) + '%;background:' + (over ? '#ef6d68' : g.cost / bud > .8 ? '#d3a441' : '#6669e8') + '"></div></div><div class="bar-list-val">$' + g.cost.toFixed(2) + '</div></div>';
  }).join('');
  const cons = st.agents.slice().sort(function (a, b) { return costOf(b) - costOf(a); }).slice(0, 5);
  const cmx = Math.max.apply(null, cons.map(function (a) { return costOf(a); }).concat([.001]));
  const inv = keys.map(function (k) {
    const g = agg[k], bud = BUD[k] || 0.2, v = bud - g.cost;
    return '<tr><td><b>' + esc2(k) + '</b></td><td class="mono-num">' + g.runs + '</td><td class="mono-num">' + fmtK(g.tin) + '</td><td class="mono-num">' + fmtK(g.tout) + '</td><td class="mono-num">$' + g.cost.toFixed(3) + '</td><td class="mono-num">$' + bud.toFixed(2) + '</td><td class="mono-num" style="color:' + (v >= 0 ? '#3fb968' : '#ef6d68') + '">' + (v >= 0 ? '+' : '−') + '$' + Math.abs(v).toFixed(2) + '</td></tr>';
  }).join('');
  return hPageHeader('Chargeback & budgets', 'Invoice-ready spend split by project, with budget caps, variance and forecast-to-end.', '<button class="btn primary sm" data-act="boardreport">Board report</button><button class="btn sm" data-act="invoicecsv">Export invoice CSV</button>')
    + '<div class="content"><div class="metrics-bar">'
    + '<div class="metric"><div class="metric-label">MTD spend</div><div class="metric-value">$' + totalSpend.toFixed(2) + '</div><div class="metric-delta">across ' + keys.length + ' projects</div></div>'
    + '<div class="metric"><div class="metric-label">Budget remaining</div><div class="metric-value">$' + Math.max(0, totalBudget - totalSpend).toFixed(2) + '</div><div class="metric-delta">of $' + totalBudget.toFixed(2) + '</div></div>'
    + '<div class="metric"><div class="metric-label">Forecast EOM</div><div class="metric-value">$' + (totalSpend * 1.55).toFixed(2) + '</div><div class="metric-delta">linear projection</div></div>'
    + '<div class="metric"><div class="metric-label">Caching savings</div><div class="metric-value">$412</div><div class="metric-delta">18% repeat-context</div></div>'
    + '</div><div class="charts-grid">'
    + '<div class="panel"><div class="panel-head"><h4>Spend by project vs budget</h4><span>MTD</span></div><div class="bar-list">' + bars + '</div></div>'
    + '<div class="panel"><div class="panel-head"><h4>Top consumers</h4><span>agents by cost</span></div><div class="bar-list">' + cons.map(function (a) {
        return '<div class="bar-list-row"><div class="bar-list-label">' + esc2(a.name.slice(0, 16)) + '</div><div class="bar-list-track"><div class="bar-list-fill" style="width:' + (costOf(a) / cmx * 100) + '%;background:#6669e8"></div></div><div class="bar-list-val">$' + costOf(a).toFixed(2) + '</div></div>';
      }).join('') + '</div></div></div>'
    + '<div class="sec-head"><h2>Invoice detail</h2><span class="meta">month-to-date</span></div>'
    + '<div class="table-wrap"><table><thead><tr><th>Project</th><th>Runs</th><th>Tokens in</th><th>Tokens out</th><th>Cost</th><th>Budget</th><th>Variance</th></tr></thead><tbody>' + inv + '</tbody></table></div>'
    + '<div class="callout">◆ <span><b>Prompt caching saved an estimated $412 this month</b> — enable prompt-caching skill fleet-wide to grow this number.</span></div></div>';
}
function hCompliance(st, residency, chainOk) {
  const rows = (st.auditRows || []).map(function (r, i) {
    return '<tr><td class="num muted mono-num">' + r.ts.slice(11, 19) + '</td><td>' + esc2(r.actor) + '</td><td><span class="row-model">' + esc2(r.action) + '</span></td><td>' + esc2(r.target) + '</td><td class="hashcell">' + r.hash + '…</td></tr>';
  }).join('');
  const ctrls = [['SOC 2 — CC6.1 logical access', false], ['SOC 2 — CC7.2 anomaly monitoring', false], ['GDPR Art. 32 — encryption at rest', false], ['GDPR — DPA available', true], ['ISO 27001 — A.12 operations security', false], ['CCPA — deletion workflow', false], ['HIPAA — BAA available', true]]
    .map(function (c) {
      return '<div class="ctrl-row"><span>' + c[0] + '</span><span class="ok" style="' + (c[1] ? 'color:var(--accent)' : '') + '">' + (c[1] ? '◆ BAA' : '✓ pass') + '</span></div>';
    }).join('');
  return hPageHeader('Compliance & audit', 'Controls posture, data governance and the tamper-evident audit trail for this workspace.')
    + '<div class="content"><div class="charts-grid">'
    + '<div class="panel"><div class="panel-head"><h4>Framework controls</h4><span>continuous checks</span></div>' + ctrls + '</div>'
    + '<div class="panel"><div class="panel-head"><h4>Data governance</h4><span>workspace scope</span></div>'
    + '<div style="margin-bottom:14px"><label class="field-label">Data residency</label><div class="seg">'
    + ['us-east-1', 'eu-central-1'].map(function (r) { return '<button class="' + (residency === r ? 'active' : '') + '" data-res="' + r + '">' + r + '</button>'; }).join('')
    + '</div><p style="color:var(--text-3);font-size:11px;margin:8px 0 0">Applies to new runs · existing telemetry stays in-region of origin.</p></div>'
    + '<div style="margin-bottom:14px"><label class="field-label">Retention policy (plan: Team)</label><select><option>24 hours — Free</option><option>30 days — Pro</option><option selected>90 days — Team</option><option>1 year+ — Enterprise</option></select></div>'
    + '<div style="display:flex;align-items:center;gap:10px"><input type="checkbox" checked readOnly /><span style="color:var(--text-2);font-size:12px">PII & secret scrubber on logs and exports</span></div>'
    + '</div></div>'
    + '<div class="sec-head"><h2>Immutable audit log</h2><span class="meta">chain-hash · SHA-256</span></div>'
    + '<div class="table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Hash</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + '<button class="btn primary sm" id="verifyBtn" style="margin-top:14px" data-act="verifychain">Verify chain integrity</button>'
    + (chainOk ? '<div class="verify-banner show">✓ chain intact — ' + ((st.auditRows || []).length + 121) + ' entries verified · 0 anomalies</div>' : '')
    + '</div>';
}

function hTeam(st) {
  return hPageHeader('Team & activity', 'Who ran, killed or published what — a live audit trail for the workspace.', '<button class="btn">Invite member</button>')
    + '<div class="content"><div class="charts-grid" style="grid-template-columns:1fr 1.3fr">'
    + '<div class="panel"><div class="panel-head"><h4>Members</h4><span>4 seats</span></div>'
    + MEMBERS.map(function (m) { return '<div class="member-row"><div class="avatar-sm">' + m.init + '</div><div class="member-name">' + m.name + '</div><div class="member-role">' + m.role + '</div></div>'; }).join('')
    + '</div><div class="panel"><div class="panel-head"><h4>Activity</h4><span>live</span></div><div class="activity-list">'
    + st.activity.slice(0, 9).map(function (a, i) { return '<div class="activity-row"><div class="activity-time">' + (i === 0 ? 'now' : a[0]) + '</div><div class="activity-text"><span class="who">' + esc2(a[1]) + '</span> ' + a[2] + '</div></div>'; }).join('')
    + '</div></div></div></div>';
}
function hSchedules(st) {
  const rows = st.schedules.map(function (s, i) {
    return '<tr><td><b style="font-size:12.6px">' + esc2(s.name) + '</b></td><td><span class="row-model">' + esc2(s.agent) + '</span></td><td class="mono-num">' + s.cadence + '</td><td class="mono-num">' + s.next + '</td>'
      + '<td><span class="status ' + s.last + '"><i></i>' + s.last + '</span></td>'
      + '<td><button class="btn sm" data-sched="' + i + '">' + (s.paused ? 'Resume' : 'Pause') + '</button></td></tr>';
  }).join('');
  return hPageHeader('Schedules', 'Recurring runs — nightly regressions, weekly audits, morning reports.', '<button class="btn primary" data-act="newsched">New schedule</button>')
    + '<div class="content"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Agent template</th><th>Cadence</th><th>Next run</th><th>Last result</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}
function hMarketplace(tab) {
  const items = MK[tab] || [];
  const grid = items.map(function (m, i) {
    const isTpl = tab === 'templates';
    return '<div class="mk-card"><div class="mk-name">' + esc2(m.name) + '<span class="rating">★ ' + m.rating.toFixed(1) + '</span></div>'
      + '<div class="mk-desc">' + esc2(m.desc) + '</div>'
      + '<div class="mk-foot"><span>' + m.installs + ' installs</span>'
      + (isTpl ? '<button class="mk-add" data-tpl="' + i + '">Install → Factory</button>' : '<button class="mk-add" data-add="' + esc2(m.name) + '">Add</button>')
      + '</div></div>';
  }).join('');
  const tabs = ['skills', 'specialists', 'templates'].map(function (t) {
    return '<div class="mk-tab ' + (tab === t ? 'active' : '') + '" data-mk="' + t + '">' + (t === 'templates' ? 'Public templates' : t.charAt(0).toUpperCase() + t.slice(1)) + '</div>';
  }).join('');
  return hPageHeader('Library · Marketplace', 'Skills inject capabilities. Specialists inject a role. Templates bundle both — install straight into the factory.')
    + '<div class="content"><div class="mk-tabs">' + tabs + '</div><div class="mk-grid">' + grid + '</div></div>';
}

const findings = stRef.current.findings;
const pendingApprovals = stRef.current.agents.filter(function (a) { return a.status === 'pending_approval'; });
const selectedRuns = stRef.current.selectedRuns;

function delegate(e) {
  const t = e.target;
  const runEl = t.closest('[data-openrun]');
  if (runEl) { setDrawerId(runEl.dataset.openrun); return; }
  const actEl = t.closest('[data-act]');
  if (actEl) {
    const act = actEl.dataset.act;
    if (act === 'palopen') { setPalOpen(true); return; }
    if (act === 'goto') { goPage(actEl.dataset.page); return; }
    if (act === 'inject') { doAction('inject').then(function (r) { if (r.ok) pushToast('Fault injected: ' + r.agent + ' · ' + r.tool, 'err', 'AF-DEMO'); }); return; }
    if (act === 'csv') { exportCsv(); return; }
    if (act === 'boardreport') { openReport(); return; }
    if (act === 'invoicecsv') { exportInvoice(); return; }
    if (act === 'newsched') {
      if (!stRef.current.schedules) seedSchedules(stRef.current);
      stRef.current.schedules.unshift({ name: 'Schedule-' + (stRef.current.schedules.length + 1), agent: 'Checkout-Tester bundle', cadence: 'Daily · 03:00 UTC', next: 'in 9h', last: 'success' });
      repaint();
      pushToast('Schedule created (draft)', 'ok');
      return;
    }
    if (act === 'verifychain') {
      const vb = document.getElementById('verifyBtn');
      if (vb) { vb.disabled = true; vb.textContent = 'Verifying…'; }
      setTimeout(function () {
        setChainOk(true);
        pushToast('Audit chain verified — tamper-evident trail intact', 'ok', 'SEC-11');
        repaint();
      }, 900);
      return;
    }
  }
  const fx = t.closest('[data-fix]');
  if (fx) { doAction('finding', { id: fx.dataset.fix, act: 'fix' }).then(function (r) { if (r.ok) pushToast('Remediation applied', 'ok'); }); return; }
  const dm = t.closest('[data-dim]');
  if (dm) { doAction('finding', { id: dm.dataset.dim, act: 'dismiss' }); return; }
  const vw = t.closest('[data-viewag]');
  if (vw) { goPage('dashboard'); setTimeout(function () { setDrawerId(vw.dataset.viewag); }, 50); return; }
  const ap = t.closest('[data-appr]');
  if (ap) { doAction('approval', { id: ap.dataset.appr, approve: true }).then(function (r) { if (r.ok) pushToast('Approved — queued for scheduler', 'ok'); }); return; }
  const dn = t.closest('[data-deny]');
  if (dn) { doAction('approval', { id: dn.dataset.deny, approve: false }).then(function (r) { if (r.ok) pushToast('Denied — run will not execute', 'warn'); }); return; }
  const rs = t.closest('[data-runsel]');
  if (rs) {
    const id = rs.dataset.runsel;
    let sel = stRef.current.selectedRuns;
    if (sel.indexOf(id) > -1) sel = sel.filter(function (x) { return x !== id; });
    else if (sel.length < 2) sel = sel.concat([id]);
    else return;
    stRef.current.selectedRuns = sel;
    repaint();
    return;
  }
  const mt = t.closest('[data-mk]');
  if (mt) { stRef.current.mkTab = mt.dataset.mk; repaint(); return; }
  const ad = t.closest('[data-add]');
  if (ad) {
    const nm = ad.dataset.add;
    if (stRef.current.mkTab === 'skills') { setSelSkills(function (s) { return s.indexOf(nm) > -1 ? s : s.concat([nm]); }); }
    else { setSelSpecialists(function (s) { return s.indexOf(nm) > -1 ? s : s.concat([nm]); }); }
    ad.classList.add('added'); ad.textContent = 'Added';
    pushToast(nm + ' added to factory composition', 'ok');
    return;
  }
  const tp = t.closest('[data-tpl]');
  if (tp) {
    const tpl = MK.templates[+tp.dataset.tpl];
    setSelSpecialists(tpl.spec.slice()); setSelSkills(tpl.skill.slice());
    setFName(tpl.baseName + '-01');
    pushToast('Template installed — review and spin up', 'ok');
    goPage('factory');
    return;
  }
  const sc = t.closest('[data-sched]');
  if (sc) {
    if (!stRef.current.schedules) seedSchedules(stRef.current);
    const i = +sc.dataset.sched;
    const s = stRef.current.schedules[i];
    s.paused = !s.paused; s.next = s.paused ? 'paused' : s.cadence.indexOf('Daily') > -1 ? 'in 8h' : 'in 2d';
    pushToast((s.paused ? 'Paused ' : 'Resumed ') + s.name, 'warn');
    repaint();
    return;
  }
  const rg = t.closest('[data-res]');
  if (rg && rg.dataset.res !== residency) {
    setResidency(rg.dataset.res);
    pushToast('Workload pinned to ' + rg.dataset.res + ' — applies to new runs', 'ok');
    repaint();
    return;
  }
  if (t.id === 'verifyBtn' || t.closest('#verifyBtn')) {
    const vb = document.getElementById('verifyBtn');
    if (vb) { vb.disabled = true; vb.textContent = 'Verifying…'; }
    setTimeout(function () {
      setChainOk(true);
      pushToast('Audit chain verified — tamper-evident trail intact', 'ok', 'SEC-11');
      repaint();
    }, 900);
    return;
  }
}
function seedSchedules(s) {
  s.schedules = [
    { name: 'Nightly regression', agent: 'Checkout-Tester bundle', cadence: 'Daily · 02:00 UTC', next: 'in 6h 12m', last: 'success' },
    { name: 'Weekly SEO audit', agent: 'seo-audit specialist', cadence: 'Mondays · 09:00 UTC', next: 'in 3d', last: 'success' },
    { name: 'Dependency scan', agent: 'Security-Auditor', cadence: 'Daily · 06:00 UTC', next: 'in 10h', last: 'failed' }
  ];
}
function exportCsv() {
  const head = 'id,agent,model,status,duration_s,cost_usd,health,tokens_in,tokens_out,errors';
  const lines = agents.map(function (a) {
    return [a.id, '"' + a.name + '"', a.model, a.status, Math.round(a.elapsed), costOf(a).toFixed(4), a.health, Math.round(a.tokensIn), Math.round(a.tokensOut), errsOf(a)].join(',');
  });
  download(head + '\n' + lines.join('\n'), 'agent-fleet_runs.csv', 'text/csv');
  pushToast('Exported ' + agents.length + ' runs → agent-fleet_runs.csv', 'ok');
}
function exportInvoice() {
  const BUD = { 'Acme Corp': 1.20, 'Internal R&D': 0.80, 'Globex Ltd': 0.60, 'Platform': 0.40, 'New Business': 0.25 };
  const BASE = { 'Acme Corp': 0.42, 'Internal R&D': 0.31, 'Globex Ltd': 0.22, 'Platform': 0.15 };
  const agg = {};
  agents.forEach(function (a) {
    const p = a.proj || 'Unassigned';
    agg[p] = agg[p] || { runs: 0, tin: 0, tout: 0, cost: BASE[p] || 0 };
    agg[p].runs++; agg[p].tin += Math.round(a.tokensIn); agg[p].tout += Math.round(a.tokensOut); agg[p].cost += costOf(a);
  });
  const head = 'project,runs,tokens_in,tokens_out,cost_usd,budget_usd';
  const lines = Object.keys(agg).map(function (k) { return [k, agg[k].runs, agg[k].tin, agg[k].tout, agg[k].cost.toFixed(4), (BUD[k] || 0.2).toFixed(2)].join(','); });
  download(head + '\n' + lines.join('\n'), 'agent-fleet_invoice.csv', 'text/csv');
  pushToast('Invoice export downloaded — chargeback ready', 'ok');
}
function download(content, filename, type) {
  const blob = new Blob([content], { type: type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
}

const est = useMemo(function () {
  const roleBlock = selSpecialists.map(function (s) { return '# ROLE: ' + s + '\nAct as the ' + s + ' specialist. Follow project conventions.'; }).join('\n---\n') || '(none selected)';
  const skillBlock = selSkills.map(function (s) { return '## skill: ' + s; }).join('\n') || '(none selected)';
  const tok = Math.round((roleBlock.length + skillBlock.length + fPrompt.length) / 4 + 2000);
  const price = MODEL_PRICE[fModel];
  const cost = (tok * .6 / 1e6) * price.in + (tok * .4 / 1e6) * price.out;
  const conflicts = [];
  if (selSkills.length > 4) conflicts.push('Prompt is getting heavy — ' + selSkills.length + ' skills may crowd out the core task.');
  if (selSpecialists.indexOf('Security Auditor') > -1 && (selSkills.indexOf('stealth-scraping') > -1 || selSpecialists.indexOf('Web Scraper') > -1))
    conflicts.push('Contradiction: Security Auditor forbids exfiltration; scraper rules mandate following targets.');
  if (selSkills.indexOf('playwright-testing') > -1 && selSkills.indexOf('stealth-scraping') > -1)
    conflicts.push('Tool conflict: playwright-testing + stealth-scraping both declare browser — last-selected wins.');
  return { tok: tok, cost: cost, conflicts: conflicts };
}, [selSpecialists, selSkills, fPrompt, fModel]);

function toggleSel(kind, val) {
  if (kind === 'spec') setSelSpecialists(function (s) { return s.indexOf(val) > -1 ? s.filter(function (x) { return x !== val; }) : s.concat([val]); });
  else setSelSkills(function (s) { return s.indexOf(val) > -1 ? s.filter(function (x) { return x !== val; }) : s.concat([val]); });
}
async function spinUpClick() {
  if (!fName.trim()) { pushToast('Give the agent a name first', 'err', 'AF-3002'); return; }
  const r = await api('/api/agents', { name: fName, prompt: fPrompt, model: fModel, specNames: selSpecialists, skillNames: selSkills });
  if (!r.ok) { pushToast(r.message || 'Could not create agent', 'err', r.error); return; }
  if (r.gated) { pushToast(fName + ' sent for approval — est $' + Number(r.estCost).toFixed(2), 'warn', 'GOV-APR'); goPage('approvals'); }
  else { pushToast(fName + ' queued — scheduler will assign a slot', 'ok'); goPage('dashboard'); }
}
async function openReport() {
  try {
    const j = await fetch('/api/report').then(function (r) { return r.json(); });
    setReport(j);
  } catch (e) { pushToast('Could not generate report', 'err'); }
}

const drawerAgent = agents.find(function (a) { return a.id === drawerId; }) || null;
const findingsCount = findings.length;
const paletteCommands = useMemo(function () {
  const cmds = [];
  NAV.filter(function (n) { return n.page; }).forEach(function (n) { cmds.push({ group: 'Navigate', icon: '→', label: 'Go to ' + n.label, action: function () { goPage(n.page); } }); });
  cmds.push({ group: 'Actions', icon: '＋', label: 'Run agent…', action: function () { goPage('factory'); } });
  cmds.push({ group: 'Actions', icon: '⚡', label: 'Inject timeout fault (demo)', action: function () { doAction('inject'); } });
  cmds.push({ group: 'Actions', icon: '◆', label: 'Generate board report', action: openReport });
  cmds.push({ group: 'Actions', icon: '✓', label: 'Review pending approvals', action: function () { goPage('approvals'); } });
  agents.filter(function (a) { return a.status === 'running'; }).slice(0, 3).forEach(function (a) {
    cmds.push({ group: 'Agents', icon: '●', label: 'Jump to ' + a.name, action: function () { goPage('dashboard'); setTimeout(function () { setDrawerId(a.id); }, 60); } });
  });
  return cmds;
}, [agents, findings.length]);
const palFiltered = paletteCommands.filter(function (c) { return c.label.toLowerCase().includes(palQ.toLowerCase()); });

function pageHtml(p) {
  const st = stRef.current;
  if (p === 'dashboard') return hDashboard(st);
  if (p === 'runs') return hRuns(st);
  if (p === 'insights') return hInsights(st);
  if (p === 'copilot') return hCopilot(st);
  if (p === 'slas') return hSlas(st);
  if (p === 'approvals') return hApprovals(st);
  if (p === 'chargeback') return hChargeback(st);
  if (p === 'compliance') return hCompliance(st, residency, chainOk);
  if (p === 'team') return hTeam(st);
  if (p === 'schedules') return hSchedules(st);
  if (p === 'marketplace') return hMarketplace(st.mkTab);
  return '';
}

const factoryPage = (
  <div className="page active" id="page-factory-live">
    <div className="page-header">
      <div className="ph-left"><h1>Agent factory</h1><p>Pick none, one or many specialists and skills — they merge into one named agent with your core prompt on top.</p></div>
    </div>
    <div className="content">
      <div className="factory-grid">
        <div>
          <div className="field"><label className="field-label">Specialists — none / one / many</label><div className="chip-row">
            {SPECIALISTS.map(function (s) {
              return <button key={s} className={'chip' + (selSpecialists.indexOf(s) > -1 ? ' selected' : '')} onClick={function () { toggleSel('spec', s); }}>{s}</button>;
            })}
          </div></div>
          <div className="field"><label className="field-label">Skills — none / one / many</label><div className="chip-row">
            {SKILLS.map(function (s) {
              return <button key={s} className={'chip' + (selSkills.indexOf(s) > -1 ? ' selected' : '')} onClick={function () { toggleSel('skill', s); }}>{s}</button>;
            })}
          </div></div>
        </div>
        <div>
          <div className="field"><label className="field-label">Agent name</label><input type="text" value={fName} onChange={function (e) { setFName(e.target.value); }} /></div>
          <div className="field"><label className="field-label">Core prompt (injected as top priority)</label><textarea value={fPrompt} onChange={function (e) { setFPrompt(e.target.value); }} /></div>
          <div className="field"><label className="field-label">Model (BYOK)</label>
            <select value={fModel} onChange={function (e) { setFModel(e.target.value); }}>
              {Object.keys(MODEL_PRICE).map(function (k) { return <option key={k} value={k}>{MODEL_PRICE[k].label}</option>; })}
            </select>
          </div>
          <button className="btn primary" style={{ width: '100%', justifyContent: 'center', padding: '10px' }} onClick={spinUpClick}>Spin up agent →</button>
        </div>
        <div className="preview-panel">
          <h4>Merged prompt preview</h4>
          <div className="prompt-box"><span className="role">{'# ROLE: ' + (selSpecialists.join(', ') || '(none selected)')}</span>{'\n\n'}{selSkills.length ? selSkills.map(function (s) { return '## skill: ' + s; }).join('\n') : '## skills: (none selected)'}{'\n\n'}<span className="task">{'# TASK (' + (fName || 'unnamed-agent') + ')\n' + fPrompt}</span></div>
          {est.conflicts.length ? <div className="conflict-note show">⚠ {est.conflicts.join(' ')}</div> : null}
          <div className="estimate-row">
            <div className="estimate-box"><b>{fmtK(est.tok)}</b><span>Tokens</span></div>
            <div className="estimate-box"><b>${est.cost.toFixed(3)}</b><span>Cost</span></div>
            <div className="estimate-box"><b>{est.conflicts.length}</b><span>Conflicts</span></div>
          </div>
          <button className="btn sm" style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }} onClick={function () { pushToast('Template saved to private workspace · frozen at current hash', 'ok'); }}>Save as private template</button>
        </div>
      </div>
    </div>
  </div>
);

return (
  <div>
    <aside className="sidebar">
      <div className="sb-top">
        <div className="sb-logo"><div className="sb-mark"></div><div className="sb-word">Agent Fleet</div></div>
        <div className="sb-ws"><div className="sb-ws-name"><span className="sq">XL</span>XLABB workspace</div><span className="chev">⌄</span></div>
      </div>
      <nav className="sb-nav">
        {NAV.map(function (n, i) {
          if (n.section) return <div className="sb-section-label" key={'s' + i}>{n.section}</div>;
          let badge = null;
          if (n.badge === true) badge = findings.length;
          if (n.badge === 'approvals') badge = pendingApprovals.length;
          if (n.page === 'dashboard') badge = running.length;
          return (
            <div key={n.page} className={'nav-item' + (view === n.page ? ' active' : '') + (n.page === 'dashboard' ? ' live' : '')} onClick={function () { goPage(n.page); }}>
              {n.icon}{n.label}
              {badge !== null && badge !== undefined ? <span className="badge">{badge}</span> : null}
            </div>
          );
        })}
      </nav>
      <div className="sb-bottom">
        <div className="nav-item" onClick={function () { setSettingsOpen(true); }}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="2" /><path d="M8 1.5v2M8 12.5v2M14.5 8h-2M3.5 8h-2M12.4 3.6l-1.4 1.4M5 9.6L3.6 11M12.4 12.4l-1.4-1.4M5 6.4L3.6 5" /></svg>
          Settings &amp; API
        </div>
      </div>
    </aside>

    <div className="main" onClick={delegate}>
      {AUTO_REFRESH.map(function (p) {
        return <div key={p} id={'page-' + p} className={'page' + (view === p ? ' active' : '')} dangerouslySetInnerHTML={{ __html: view === p ? pageHtml(p) : '' }} />;
      })}
      {view === 'factory' ? factoryPage : null}
      {view === 'runs' && selectedRuns.length > 0 ? (
        <div className="compare-bar open">
          <span style={{ fontSize: '12.5px', color: 'var(--text-2)' }}>
            {selectedRuns.length === 2
              ? agents.filter(function (a) { return selectedRuns.indexOf(a.id) > -1; }).map(function (a) { return a.name; }).join('  vs  ')
              : '1 more run needed'}
          </span>
          <button className="btn primary sm" disabled={selectedRuns.length !== 2} onClick={function () { repaint(); pushToast('Comparison rendered below the table', 'ok'); }}>Compare runs</button>
        </div>
      ) : null}
    </div>

    <div className={'scrim' + (drawerAgent ? ' open' : '')} onClick={function () { setDrawerId(null); }}></div>
    <aside className={'drawer' + (drawerAgent ? ' open' : '')}>
      <div className="drawer-head">
        <div>
          <h3>{drawerAgent ? drawerAgent.name : ''}</h3>
          {drawerAgent ? <span className={'status ' + drawerAgent.status}><i></i>{drawerAgent.status}</span> : null}
        </div>
        <button className="drawer-close" onClick={function () { setDrawerId(null); }}>✕</button>
      </div>
      {drawerAgent ? (
        <div className="drawer-body">
          <div className="stat-grid">
            {[['Model', drawerAgent.model], ['Elapsed', mmss(drawerAgent.elapsed)], ['Health', drawerAgent.health + '%'], ['Tokens in', fmtK(drawerAgent.tokensIn)], ['Tokens out', fmtK(drawerAgent.tokensOut)], ['Cost', '$' + costOf(drawerAgent).toFixed(3)]]
              .map(function (s, i) { return <div key={i}><div className="l">{s[0]}</div><div className="v">{String(s[1])}</div></div>; })}
          </div>
          <div className="drawer-sub">Tool call waterfall</div>
          {TOOLS.map(function (t, i) {
            const err = (drawerAgent.errs[t] || 0) > 0;
            const dur = 120 + ((drawerAgent.calls || 1) * 37 % 800);
            return <div className="wf-row" key={t}><div className="wf-tool">{t}</div><div className="wf-track"><div className={'wf-bar' + (err ? ' err' : '')} style={{ width: (dur / 900 * 100) + '%' }}></div></div><div className="wf-dur">{err ? drawerAgent.errs[t] + '× err' : dur + 'ms'}</div></div>;
          })}
          <div className="drawer-sub" style={{ marginTop: '18px' }}>Log tail</div>
          <div className="log-box">
            {(drawerAgent.lastError ? '<span class="log-line err">' + drawerAgent.lastError + '</span>' : '<span class="log-line">no errors recorded</span>')}
          </div>
        </div>
      ) : <div className="drawer-body"></div>}
      <div className="drawer-actions">
        <button className="btn" onClick={function () { pushToast('Full logs stream in the deep-dive view (V1.1)', 'ok'); }}>View logs</button>
        <button className="btn" onClick={function () {
          if (!drawerAgent) return;
          const TAGSEL = { tester: ['Tester (Playwright)', 'python-expert', 'playwright-testing'], researcher: ['Researcher', 'deep-research'], docs: ['Docs Writer', 'technical-writing'], nextjs: ['Coder (Next.js)', 'nextjs-14'], coder: ['Coder (Python)', 'python-expert'], scraper: ['Web Scraper', 'stealth-scraping'], security: ['Security Auditor', 'nextjs-14'], analyst: ['Data Analyst', 'sql-analyst'] };
          const sel = TAGSEL[drawerAgent.tags[0]] || { spec: [], skill: [] };
          setSelSpecialists(sel.spec.slice()); setSelSkills(sel.skill.slice());
          setFName(drawerAgent.name + '-fork');
          setDrawerId(null); goPage('factory');
        }}>Fork → Factory</button>
        <button className="btn danger" onClick={async function () {
          await api('/api/action', { kind: 'control', id: drawerAgent.id, action: 'kill' });
          pushToast(drawerAgent.name + ' killed — partial metrics preserved', 'warn');
          setDrawerId(null);
        }}>Kill</button>
      </div>
    </aside>

    <div className={'scrim' + (settingsOpen ? ' open' : '')} onClick={function () { setSettingsOpen(false); }}></div>
    <aside className={'drawer' + (settingsOpen ? ' open' : '')} style={{ width: 460 }}>
      <div className="drawer-head"><div><h3>Settings</h3></div><button className="drawer-close" onClick={function () { setSettingsOpen(false); }}>✕</button></div>
      <div className="settings-tabs">
        {[['guardrails', 'Guardrails'], ['sso', 'SSO & SCIM'], ['integrations', 'Integrations'], ['tokens', 'API & CLI']].map(function (t) {
          return <div key={t[0]} className={'settings-tab' + (settingsTab === t[0] ? ' active' : '')} onClick={function () { setSettingsTab(t[0]); }}>{t[1]}</div>;
        })}
      </div>
      {settingsTab === 'guardrails' ? (
        <div className="drawer-body">
          <div className="field"><label className="field-label">Session budget cap</label>
            <input type="text" value={capLocal} onChange={function (e) { setCapLocal(e.target.value); }}
              onBlur={async function () {
                const v = parseFloat(capLocal.replace(/[^0-9.]/g, ''));
                if (v > 0) { await api('/api/action', { kind: 'settings', settings: { cap: v } }); pushToast('Session budget cap set to $' + v.toFixed(2), 'ok'); }
              }} />
          </div>
          <div className="field"><label className="field-label">Auto-pause fleet when cap is reached</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input type="checkbox" defaultChecked />
              <span style={{ color: 'var(--text-2)', fontSize: 12 }}>Stops new runs, lets running agents finish</span>
            </div>
          </div>
          <div className="field"><label className="field-label">Approval threshold — runs above this go to Approvals</label>
            <input type="text" value={thrLocal} onChange={function (e) { setThrLocal(e.target.value); }}
              onBlur={async function () {
                const v = parseFloat(thrLocal.replace(/[^0-9.]/g, ''));
                if (v > 0) { await api('/api/action', { kind: 'settings', settings: { threshold: v } }); pushToast('Approval threshold set to $' + v.toFixed(2), 'ok'); }
              }} />
          </div>
          <div className="field"><label className="field-label">Auto-kill stalled agents after</label><input type="text" defaultValue="60 seconds of 0 tok/s" /></div>
          <div className="field">
            <label className="field-label">Max concurrency — {concLocal} agents</label>
            <input type="range" min="1" max="20" value={concLocal}
              onChange={function (e) { setConcLocal(+e.target.value); }}
              onMouseUp={async function (e) { await api('/api/action', { kind: 'settings', settings: { maxcon: +e.target.value } }); pushToast('Max concurrency set to ' + e.target.value, 'ok'); }} />
          </div>
        </div>
      ) : null}
      {settingsTab === 'sso' ? (
        <div className="drawer-body">
          <div className="field"><label className="field-label">IdP metadata URL (SAML)</label><input type="text" defaultValue="https://idp.xlabb.io/metadata/saml" /></div>
          <div className="field"><label className="field-label">OIDC discovery URL</label><input type="text" defaultValue="https://idp.xlabb.io/.well-known/openid-configuration" /></div>
          <div className="field"><label className="field-label">Enforce SSO for all members</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input type="checkbox" />
              <span style={{ color: 'var(--text-2)', fontSize: 12 }}>Password login disabled workspace-wide</span>
            </div>
          </div>
          <button className="btn primary sm" onClick={function () { pushToast('SSO connection healthy — idp.xlabb.io responded in 142ms', 'ok'); }}>Test connection</button>
        </div>
      ) : null}
      {settingsTab === 'integrations' ? (
        <div className="drawer-body">
          {[['Slack', 'Fleet alerts to #fleet-alerts · /fleet commands'], ['PagerDuty', 'Page on-call when guardrail aborts spike >2σ'], ['Datadog / OTLP', 'Export runs & tool calls as spans + metrics'], ['SIEM export', 'Audit log streaming — JSONL over HTTPS']].map(function (c, i) {
            return <div className="int-card" key={i}><div><b>{c[0]}</b><p>{c[1]}</p></div><IntToggle /></div>;
          })}
        </div>
      ) : null}
      {settingsTab === 'tokens' ? (
        <div className="drawer-body">
          <div className="token-row"><div><div className="token-name">ci-pipeline</div><div className="token-meta">created Aug 12 · last used 2h ago</div></div><button className="btn sm">Revoke</button></div>
          <div className="token-row"><div><div className="token-name">local-dev</div><div className="token-meta">created Jul 30 · last used 5d ago</div></div><button className="btn sm">Revoke</button></div>
          <button className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 14 }} onClick={function () {
            const tok = 'flt_live_' + Array.from({ length: 24 }, function () { return 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]; }).join('');
            pushToast('Token generated: ' + tok.slice(0, 18) + '… (copy now — shown once)', 'ok');
          }}>Generate new token</button>
        </div>
      ) : null}
    </aside>

    <div className={'palette-scrim' + (palOpen ? ' open' : '')} onClick={function (e) { if (e.target.id === 'paletteScrim') setPalOpen(false); }}>
      <div className="palette">
        <div className="palette-input"><span style={{ color: 'var(--text-3)' }}>⌘</span>
          <input autoFocus={palOpen} value={palQ} placeholder="Jump to a page, agent, or action…" onChange={function (e) { setPalQ(e.target.value); }}
            onKeyDown={function (e) {
              if (e.key === 'Enter') {
                const f = paletteCommands.filter(function (c) { return c.label.toLowerCase().includes(palQ.toLowerCase()); });
                if (f[0]) { f[0].action(); setPalOpen(false); }
              }
            }} />
        </div>
        <div className="palette-list">
          {paletteCommands.filter(function (c) { return c.label.toLowerCase().includes(palQ.toLowerCase()); }).map(function (c, i) {
            return <div key={i} className="palette-item" onClick={function () { c.action(); setPalOpen(false); }}><span className="ic">{c.icon}</span>{c.label}<span className="k">↵</span></div>;
          })}
        </div>
      </div>
    </div>

    {report ? (
      <div className="rep-scrim open" onClick={function (e) { if (e.target.id === 'repScrim') setReport(null); }}>
        <div className="rep-modal">
          <div className="rep-head">
            <div><h3>Weekly fleet report</h3><span className="mono-num" style={{ color: 'var(--text-3)' }}>{report.stamp}</span></div>
            <button className="drawer-close" onClick={function () { setReport(null); }}>✕</button>
          </div>
          <div className="rep-body" id="repBody">
            <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(6,1fr)' }}>
              {running.length !== undefined && [
                ['Agents', String(agents.length)], ['Running', String(running.length)],
                ['Spend', '$' + agents.reduce(function (s, a) { return s + costOf(a); }, 0).toFixed(2)],
                ['Avg health', Math.round(agents.reduce(function (s, a) { return s + a.health; }, 0) / (agents.length || 1)) + '%'],
                ['Findings', String(findings.length)], ['Pending approvals', String(pendingApprovals.length)]
              ].map(function (k, i) { return <div key={i}><div className="l">{k[0]}</div><div className="v">{k[1]}</div></div>; })}
            </div>
            <pre className="prompt-box" style={{ whiteSpace: 'pre-wrap' }}>{report.md}</pre>
          </div>
          <div className="drawer-actions">
            <button className="btn" onClick={function () {
              try { navigator.clipboard.writeText(report.md); pushToast('Report markdown copied', 'ok'); } catch (err) { pushToast('Clipboard unavailable', 'warn'); }
            }}>Copy markdown</button>
            <button className="btn primary" onClick={function () {
              const blob = new Blob([report.md], { type: 'text/markdown' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a'); link.href = url; link.download = 'agent-fleet-weekly-report.md'; link.click();
              pushToast('Board report downloaded (.md)', 'ok');
            }}>Download .md</button>
            <button className="btn" onClick={function () { setReport(null); }}>Close</button>
          </div>
        </div>
      </div>
    ) : null}

    {confirmKill ? (
      <div className="modal open">
        <div className="mbox">
          <h4>Kill {confirmKill.name}?</h4>
          <p>Partial metrics are kept. The agent stops at the next tool boundary.</p>
          <div className="mbtns">
            <button className="btn ghost sm" onClick={function () { setConfirmKill(null); }}>Cancel</button>
            <button className="btn danger sm" onClick={async function () {
              await api('/api/action', { kind: 'control', id: confirmKill.id, action: 'kill' });
              pushToast(confirmKill.name + ' killed — partial metrics preserved', 'warn');
              setConfirmKill(null);
            }}>Kill run</button>
          </div>
        </div>
      </div>
    ) : null}

    <div className="toasts">
      {toasts.map(function (t) {
        return <div key={t.id} className={'toast ' + t.type}>{t.msg}{t.code ? <span className="tc">{t.code}</span> : null}</div>;
      })}
    </div>
  </div>
);
}
