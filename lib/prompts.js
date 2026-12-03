// Prompt compiler + estimation + lint.
// The same functions run in the Studio (live preview) and on the server (write path),
// so what you see in the editor is literally what the agent gets.

import {
  DEFAULT_MODEL,
  GUARDRAIL_DEFAULTS,
  MODEL_BY_ID,
  OUTPUT_FORMAT_BY_ID,
  SKILL_BY_ID,
  SPECIALIST_BY_ID,
  TEMPLATE_BY_ID,
  TOOL_BY_ID
} from './constants';

const AVATAR_COLORS = ['#b8e986', '#8be0c6', '#7aa7ff', '#e8a87c', '#b49cff', '#f0cf6c'];

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function pickColor(seed) {
  const s = String(seed || 'agent');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function estimateTokens(text) {
  return Math.max(0, Math.ceil(String(text || '').length / 4));
}

export function formatMoney(value, digits) {
  const v = Number(value || 0);
  const d = digits === undefined ? (v < 1 ? 3 : 2) : digits;
  return '$' + v.toFixed(d);
}

function cleanArray(value, limit) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    const key = String(item || '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
    if (out.length >= limit) break;
  }
  return out;
}

export function normalizeAgent(raw) {
  const input = raw || {};
  const template = input.template ? TEMPLATE_BY_ID[input.template] : null;
  const base = template
    ? {
        name: template.name,
        description: template.blurb,
        model: template.model,
        corePrompt: template.prompt,
        specialists: [template.specialist],
        skills: template.skills,
        tools: template.tools,
        project: template.project,
        tags: template.tags
      }
    : {};
  const merged = { ...base, ...input };
  const guardrails = { ...GUARDRAIL_DEFAULTS, ...(merged.guardrails || {}) };
  const model = MODEL_BY_ID[merged.model] ? merged.model : DEFAULT_MODEL;
  const maxTokens = clampInt(guardrails.maxTokens, 256, 64000, GUARDRAIL_DEFAULTS.maxTokens);
  const budget = clampFloat(guardrails.budget, 0.01, 50, GUARDRAIL_DEFAULTS.budget);
  const name = String(merged.name || 'Untitled agent').slice(0, 64);
  const out = {
    name,
    slug: slugify(merged.slug || name),
    description: String(merged.description || '').slice(0, 240),
    model,
    corePrompt: String(merged.corePrompt || '').slice(0, 20000),
    specialists: cleanArray(merged.specialists, 3).filter((id) => SPECIALIST_BY_ID[id]),
    skills: cleanArray(merged.skills, 8).filter((id) => SKILL_BY_ID[id]),
    tools: cleanArray(merged.tools, 8).filter((id) => TOOL_BY_ID[id]),
    project: String(merged.project || 'New Business').slice(0, 48),
    tags: cleanArray(merged.tags, 6).map((t) => String(t).slice(0, 24)),
    color: merged.color || pickColor(name),
    status: merged.status === 'archived' ? 'archived' : 'active',
    guardrails: {
      budget,
      maxTokens,
      approvalOver: clampFloat(guardrails.approvalOver, 0, 100, GUARDRAIL_DEFAULTS.approvalOver),
      timeoutMin: clampInt(guardrails.timeoutMin, 1, 720, GUARDRAIL_DEFAULTS.timeoutMin),
      humanInLoop: guardrails.humanInLoop !== false,
      allowedDomains: cleanArray(guardrails.allowedDomains, 12),
      outputFormat: OUTPUT_FORMAT_BY_ID[guardrails.outputFormat] ? guardrails.outputFormat : 'summary',
      allowWrite: Boolean(guardrails.allowWrite)
    }
  };
  // Preserve persistence metadata when the caller passed a stored agent.
  if (merged.id) out.id = String(merged.id);
  if (merged.version) out.version = Number(merged.version);
  if (merged.createdAt) out.createdAt = merged.createdAt;
  if (merged.updatedAt) out.updatedAt = merged.updatedAt;
  if (merged.createdBy) out.createdBy = merged.createdBy;
  return out;
}

function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}
function clampFloat(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function composeAgent(agent) {
  const norm = normalizeAgent(agent);
  const model = MODEL_BY_ID[norm.model];
  const specialists = norm.specialists.map((id) => SPECIALIST_BY_ID[id]).filter(Boolean);
  const skills = norm.skills.map((id) => SKILL_BY_ID[id]).filter(Boolean);
  const tools = norm.tools.map((id) => TOOL_BY_ID[id]).filter(Boolean);
  const g = norm.guardrails;
  const format = OUTPUT_FORMAT_BY_ID[g.outputFormat] || OUTPUT_FORMAT_BY_ID.summary;

  const sections = [];

  sections.push({
    id: 'identity',
    label: 'Identity',
    tone: 'accent',
    text: [
      `You are "${norm.name}", an autonomous agent in the ${norm.project} workspace.`,
      norm.description ? norm.description : 'You are precise, brief and allergic to filler.',
      `Runtime: ${model.name} via ${model.vendor} · ${model.ctx.toLocaleString()} token context.`
    ].join('\n')
  });

  sections.push({
    id: 'mission',
    label: 'Mission',
    tone: 'ink',
    text: norm.corePrompt.trim() || '(No core instructions yet — add the one job this agent exists to do.)'
  });

  if (specialists.length) {
    sections.push({
      id: 'specialists',
      label: specialists.length > 1 ? 'Specialist directives' : 'Specialist directive',
      tone: 'mint',
      text: specialists.map((s) => `### ${s.name}\n${s.prompt}`).join('\n\n')
    });
  }

  if (skills.length) {
    sections.push({
      id: 'skills',
      label: `Loaded skills (${skills.length})`,
      tone: 'violet',
      text: skills.map((s) => `### ${s.name}\n${s.prompt}`).join('\n\n')
    });
  }

  sections.push({
    id: 'tools',
    label: tools.length ? `Toolbox (${tools.length})` : 'Toolbox (none)',
    tone: 'blue',
    text: tools.length
      ? tools.map((t) => `- \`${t.label}\` [${t.risk}] ${t.blurb}\n  Policy: ${t.policy}`).join('\n')
      : 'You have no tools. Reason from the provided context only, and say what you could not verify.'
  });

  const guardLines = [
    `- Hard spend cap: $${g.budget.toFixed(2)} per run. At 80% of the cap, stop and report what is left undone.`,
    `- Output ceiling: ${g.maxTokens.toLocaleString()} tokens. Be brief before you are thorough.`,
    `- Wall clock: ${g.timeoutMin} minutes. If the clock is the blocker, hand off a partial with the exact next step.`
  ];
  if (g.humanInLoop) guardLines.push('- Human in the loop: ask before destructive writes, outbound email, or anything that spends money.');
  else guardLines.push('- Human in the loop: not required for this agent. Stay strictly inside the sandbox.');
  guardLines.push(
    g.allowWrite
      ? '- Filesystem: writes allowed inside the sandbox. Read before you write, and show a diff first.'
      : '- Filesystem: read-only. Propose patches instead of applying them.'
  );
  if (g.allowedDomains.length) guardLines.push(`- Network allowlist: ${g.allowedDomains.join(', ')}.`);
  guardLines.push('- Rule zero: if a request conflicts with these guardrails, the guardrails win. Say so out loud.');
  sections.push({ id: 'guardrails', label: 'Guardrails', tone: 'amber', text: guardLines.join('\n') });

  sections.push({
    id: 'output',
    label: 'Output contract',
    tone: 'ink',
    text: format.spec
  });

  sections.push({
    id: 'escalation',
    label: 'Escalation',
    tone: 'danger',
    text:
      'If you are blocked, do not loop. Write one line to the run log with what you tried, what failed and the smallest decision a human needs to make. Then stop.'
  });

  const text = sections.map((s) => `# ${s.label.toUpperCase()}\n${s.text}`).join('\n\n');
  const tokens = estimateTokens(text);
  return { sections, text, tokens, model, norm };
}

export function estimateRun(agent, options) {
  const opts = options || {};
  const { text, tokens, model } = composeAgent(agent);
  const taskTokens = Math.max(20, Number(opts.taskTokens) || 420);
  const tempInputs = Math.round(taskTokens * 0.35);
  const inputTokens = tokens + taskTokens + tempInputs;
  const g = normalizeAgent(agent).guardrails;
  const outputTokens = Math.round(g.maxTokens * 0.55);
  const cost = (inputTokens / 1e6) * model.in + (outputTokens / 1e6) * model.out;
  const ctxPct = Math.min(100, (inputTokens / model.ctx) * 100);
  const estSeconds = Math.max(90, Math.min(1500, Math.round(outputTokens / Math.max(20, model.tps) * 3.2 + 60)));
  return { inputTokens, outputTokens, cost, ctxPct, estSeconds, promptTokens: tokens, model, text };
}

export function detectIssues(agent) {
  const a = normalizeAgent(agent);
  const issues = [];
  const skills = a.skills.map((id) => SKILL_BY_ID[id]).filter(Boolean);
  const specialists = a.specialists.map((id) => SPECIALIST_BY_ID[id]).filter(Boolean);
  const tools = new Set(a.tools);
  const model = MODEL_BY_ID[a.model];
  const { tokens } = composeAgent(a);
  const g = a.guardrails;

  if (!a.name || a.name === 'Untitled agent') {
    issues.push({ level: 'warn', title: 'No callsign', detail: 'Give it a name a teammate can shout across the room.' });
  }
  if (!a.corePrompt.trim()) {
    issues.push({ level: 'danger', title: 'Mission is empty', detail: 'Without a job to do, the model will invent one. Write the core instruction.' });
  }
  if (a.corePrompt.length > 2400) {
    issues.push({ level: 'warn', title: 'Mission is a novel', detail: 'Past ~2,400 characters the model starts skimming. Move reusable rules into skills.' });
  }
  if (a.skills.length > 5) {
    issues.push({
      level: 'warn',
      title: `${a.skills.length} skills is prompt soup`,
      detail: 'Every skill competes for attention. Keep the 3–4 that change behaviour for this job.'
    });
  }
  if (a.specialists.length > 2) {
    issues.push({ level: 'info', title: 'Three roles, one brain', detail: 'Multiple specialists work, but the strongest directive usually wins. Keep one primary role.' });
  }
  if (skills.some((s) => s.id === 'stealth-scraping') && specialists.some((s) => s.id === 'threat-modeler')) {
    issues.push({
      level: 'danger',
      title: 'Contradictory mandate',
      detail: 'Threat Modeler is told to minimise data collection; stealth-scraping pushes the other way. Pick one ethical stance.'
    });
  }
  if (skills.some((s) => s.id === 'playwright-testing') && !tools.has('playwright')) {
    issues.push({ level: 'warn', title: 'Skill without its tool', detail: 'playwright-testing is loaded but the playwright tool is off. The skill is just words.' });
  }
  if (skills.some((s) => s.id === 'sql-analyst') && !tools.has('sql_query')) {
    issues.push({ level: 'warn', title: 'SQL skill, no SQL tool', detail: 'Enable sql_query or the agent can only talk about queries, not run them.' });
  }
  if (skills.some((s) => s.id === 'deep-research') && !tools.has('http_fetch')) {
    issues.push({ level: 'warn', title: 'Research without the web', detail: 'deep-research needs http_fetch (or vector_search) to leave the room.' });
  }
  if (tools.has('bash') && !g.humanInLoop) {
    issues.push({ level: 'warn', title: 'Shell + no human', detail: 'High-risk tool with no human checkpoint is how demos become incidents.' });
  }
  if (tools.has('write_file') && !g.allowWrite) {
    issues.push({ level: 'info', title: 'Writes disabled', detail: 'write_file is enabled but file writes are off in guardrails. The agent can read, not write.' });
  }
  if (a.skills.length === 0 && a.tools.length === 0) {
    issues.push({ level: 'info', title: 'Bare model', detail: 'No skills or tools — fine for a copy pass, useless for a job that needs ground truth.' });
  }
  if (tokens > model.ctx * 0.35) {
    issues.push({
      level: 'danger',
      title: 'Context hog',
      detail: `Compiled prompt is ${Math.round(tokens / 1000)}k tokens, ${Math.round((tokens / model.ctx) * 100)}% of ${model.name}'s window. Leave room for the task.`
    });
  }
  if (g.budget < 0.08) {
    issues.push({ level: 'warn', title: 'Budget too tight', detail: `$${g.budget.toFixed(2)} will get you killed mid-run on ${model.name}. Bump it or pick a cheaper model.` });
  }
  if (g.maxTokens > 16000) {
    issues.push({ level: 'info', title: 'Chatty ceiling', detail: 'A 16k+ output ceiling invites rambling. Most deliverables fit in 4k.' });
  }
  if (g.approvalOver > g.budget) {
    issues.push({
      level: 'info',
      title: 'Approval gate is above the budget',
      detail: `The gate is $${g.approvalOver.toFixed(2)} but this agent's run budget is $${g.budget.toFixed(2)}. Estimates under the budget will never reach the gate — lower the threshold if you want a human checkpoint.`
    });
  }
  if (!a.description) {
    issues.push({ level: 'info', title: 'No one-line description', detail: 'Future you will not remember why this agent exists. One sentence.' });
  }
  return issues;
}

export function projectRunCost(agent) {
  return estimateRun(agent).cost;
}

export function buildDefaultAgent(partial) {
  return normalizeAgent({
    name: 'Untitled agent',
    description: '',
    model: DEFAULT_MODEL,
    corePrompt: '',
    specialists: [],
    skills: [],
    tools: [],
    project: 'Internal R&D',
    tags: [],
    guardrails: GUARDRAIL_DEFAULTS,
    ...(partial || {})
  });
}

export function buildTaskPrompt(agent) {
  const a = normalizeAgent(agent);
  const role = a.specialists.length ? SPECIALIST_BY_ID[a.specialists[0]]?.name : 'generalist';
  return `Act as ${a.name} (${role}) on ${a.project}. Follow the system prompt and guardrails exactly.`;
}
