'use client';

import { useState } from 'react';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { Modal } from '@/components/ui/Controls';
import Icon from '@/components/ui/Icons';
import { PLANS } from '@/lib/constants';

export default function UpgradeModal() {
  const { proOpen, setProOpen, proReason, upgrade, plan } = useFleet();
  const [loading, setLoading] = useState(false);
  const already = plan === 'pro' || plan === 'team';

  async function go() {
    setLoading(true);
    await upgrade();
    setLoading(false);
  }

  return (
    <Modal
      open={proOpen}
      onClose={() => setProOpen(false)}
      title={already ? 'You are already on Fleet Pro.' : 'Unlock the rest of the flight plan.'}
      sub={proReason || 'The first three lessons are free. Pro opens the academy, unlimited agents and the full flight recorder.'}
      footer={
        already ? (
          <button className="btn btn-primary" onClick={() => setProOpen(false)}>
            Back to flying
          </button>
        ) : (
          <>
            <button className="btn btn-ghost" onClick={() => setProOpen(false)}>
              Not yet
            </button>
            <button className="btn btn-primary" onClick={go} disabled={loading}>
              <Icon name="zap" size={13} />
              {loading ? 'Opening checkout…' : 'Upgrade — $24/mo'}
            </button>
          </>
        )
      }
    >
      <div className="plan-grid">
        <div className="plan-box">
          <div className="rmono" style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
            {PLANS.free.name}
          </div>
          <div className="pp">
            $0<small> / forever</small>
          </div>
          <ul>
            {PLANS.free.features.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
        <div className="plan-box pro">
          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--signal)' }}>
            {PLANS.pro.name}
          </div>
          <div className="pp">
            $24<small> / month</small>
          </div>
          <ul>
            {PLANS.pro.features.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="upgrade-note">
        Demo workspace: upgrading applies instantly and exists to show the flow. With STRIPE_SECRET_KEY + STRIPE_PRICE_ID set, this opens a
        real Stripe Checkout session and the webhook flips the plan. Cancel any time; your agents are never held hostage.
      </div>
    </Modal>
  );
}
