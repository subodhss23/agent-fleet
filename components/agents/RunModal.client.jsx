'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { Modal } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { estimateRun } from '@/lib/prompts';
import { money, compact } from '@/lib/format';
import { MODEL_BY_ID } from '@/lib/constants';
import { capture } from '@/lib/analytics';

const SUGGESTIONS = {
  'qa-slinger': ['Reproduce the checkout failure on Safari and leave a failing test.', 'Audit the last three flaky specs and fix the root cause.'],
  'investigation-lead': ['Build a cited dossier on the target company with a verdict.', 'Pressure-test the pricing claim with three sources.'],
  'systems-architect': ['Find the slowest reporting query and ship a reversible migration.', 'Design the events partition strategy for 400M rows.'],
  'scrape-ops': ['Collect the allowlisted pricing pages and return the manifest.', 'Check robots.txt before crawling the new competitor.'],
  'threat-modeler': ['Threat-model the webhook branch and write the on-call note.', 'Hunt for secrets in the new integration configs.'],
  'data-alchemist': ['Build the Monday product digest with caveats attached.', 'Find why week-2 retention moved and say what would change your mind.'],
  default: ['Take the next task from the queue and report the outcome.', 'Reproduce the reported issue before changing anything.']
};

export default function RunModal() {
  const { runAgentId, setRunAgentId, settings, pushToast } = useFleet();
  const router = useRouter();
  const [agent, setAgent] = useState(null);
  const [task, setTask] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!runAgentId) return;
    setLoading(true);
    setTask('');
    fetch('/api/agents/' + runAgentId, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setAgent(d.agent);
        else setAgent(null);
      })
      .catch(() => setAgent(null))
      .finally(() => setLoading(false));
  }, [runAgentId]);

  const suggestion = useMemo(() => {
    if (!agent) return SUGGESTIONS.default[0];
    const spec = agent.specialists && agent.specialists[0];
    const list = SUGGESTIONS[spec] || SUGGESTIONS.default;
    return list[0];
  }, [agent]);

  const estimate = useMemo(() => {
    if (!agent) return null;
    return estimateRun(agent, { taskTokens: Math.max(80, Math.round(task.length / 4) + 220) });
  }, [agent, task]);

  const gated = estimate && estimate.cost > Number(settings.approvalThreshold || 0.35);

  async function submit() {
    if (!agent || !task.trim()) {
      pushToast('Give it one job first — a run without a task is just a tab.', 'warn');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/agents/' + agent.id + '/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task })
      });
      const data = await res.json();
      if (!data.ok) {
        pushToast(data.message || 'Could not start the run', 'err', data.error);
        return;
      }
      capture('run_started', { agent_id: agent.id, model: agent.model, mode: 'live', gated: Boolean(data.gated) });
      setRunAgentId(null);
      if (data.gated) {
        pushToast(`Held for approval — estimated ${money(estimate.cost)} is over the ${money(settings.approvalThreshold)} gate.`, 'warn');
        router.push('/approvals');
      } else {
        pushToast(`${agent.name} is queued. The black box has it from here.`, 'ok');
        router.push('/runs');
      }
    } catch (e) {
      console.error('AF run launch failed', e);
      pushToast('Could not open the runs view — the run itself was created.', 'err');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={Boolean(runAgentId)}
      onClose={() => setRunAgentId(null)}
      title={agent ? 'Run ' + agent.name : loading ? 'Loading agent…' : 'Agent unavailable'}
      sub="One task, one budget, one stop condition. The engine enforces all three."
      footer={
        <>
          <button className="btn btn-ghost" onClick={() => setRunAgentId(null)}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={!agent || submitting || !task.trim()}>
            <Icon name="play" size={13} />
            {submitting ? 'Launching…' : 'Launch run'}
          </button>
        </>
      }
    >
      {!agent && !loading && <div className="notice">That agent may have been archived. Pick another from the hangar.</div>}
      {agent && (
        <div className="stack" style={{ gap: 16 }}>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <span className="tag signal">{MODEL_BY_ID[agent.model]?.name || agent.model}</span>
            <span className="tag">{agent.project}</span>
            <span className="tag">v{agent.version}</span>
            <span className="tag">cap {money(agent.guardrails?.budget)}</span>
          </div>
          <div className="field">
            <label className="label" htmlFor="run-task">
              The task
              <span className="hint">Be specific. “Look into it” is how runs become expensive.</span>
            </label>
            <textarea
              id="run-task"
              className="textarea"
              rows={4}
              value={task}
              onChange={(e) => setTask(e.target.value)}
              placeholder={suggestion}
              autoFocus
            />
            <button type="button" className="link mono" style={{ alignSelf: 'flex-start', fontSize: 10, background: 'none', border: 0 }} onClick={() => setTask(suggestion)}>
              Use suggestion →
            </button>
          </div>
          {estimate && (
            <div className="panel" style={{ background: 'var(--bg-2)' }}>
              <div className="panel-body" style={{ padding: '12px 14px' }}>
                <div className="est-row">
                  <span className="k">Compiled prompt</span>
                  <span className="v">{compact(estimate.promptTokens)} tok</span>
                </div>
                <div className="est-row">
                  <span className="k">Projected input / output</span>
                  <span className="v">
                    {compact(estimate.inputTokens)} / {compact(estimate.outputTokens)}
                  </span>
                </div>
                <div className="est-row">
                  <span className="k">Context pressure</span>
                  <span className="v">{estimate.ctxPct.toFixed(1)}%</span>
                </div>
                <div className="est-row">
                  <span className="k">Estimated cost</span>
                  <span className="v" style={{ color: gated ? 'var(--amber)' : 'var(--signal)' }}>
                    {money(estimate.cost)}
                  </span>
                </div>
                {gated && (
                  <div className="notice" style={{ marginTop: 8, borderColor: 'var(--signal-line)' }}>
                    <b>Approval gate.</b> This estimate is over your {money(settings.approvalThreshold)} threshold. No tokens burn until an admin approves.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
