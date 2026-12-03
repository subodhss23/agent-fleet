'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon, { BrandMark, GoogleMark } from '@/components/ui/Icons';
import { capture } from '@/lib/analytics';

export default function LoginForm({ googleEnabled, demoEnabled = true, error }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(
    error === 'google_not_configured'
      ? 'Google OAuth is not configured on this instance. Use the demo fleet below — it is the same app, same data.'
      : error === 'oauth_failed'
        ? 'Google said no. Try again, or use the demo fleet.'
        : error
          ? 'That sign-in attempt did not land. Try the demo fleet below.'
          : null
  );

  async function demo() {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const data = await res.json();
      if (!data.ok) {
        setErr(data.message || 'Could not start the demo session.');
        setLoading(false);
        return;
      }
      capture('demo_entered', {});
      router.push('/deck');
      router.refresh();
    } catch (e) {
      setErr('Network hiccup. Try again.');
      setLoading(false);
    }
  }

  return (
    <div className="login">
      <section className="login-left">
        <div className="login-brand">
          <BrandMark size={30} />
          <div>
            <div className="brand-word" style={{ fontSize: 16 }}>
              AGENT <span>FLEET</span>
            </div>
            <div className="brand-sub">Mission control for agents</div>
          </div>
        </div>

        <div className="login-hero">
          <div className="eyebrow">Flight recorder · live radar · prompt compiler</div>
          <h1>
            Your agents finally have a <em>black box.</em>
          </h1>
          <p>
            Agent Fleet is the console for people who actually ship agents. Compile prompts you can read, version them like code, watch
            every tool call land, and kill runaway spend before it becomes a story in the retro.
          </p>
          <div className="login-ticks">
            <span className="login-tick">
              <i /> Live fleet radar
            </span>
            <span className="login-tick">
              <i /> Prompt versions + diffs
            </span>
            <span className="login-tick">
              <i /> Flight school, 12 lessons
            </span>
            <span className="login-tick">
              <i /> Approval gates + budgets
            </span>
          </div>
        </div>

        <div className="login-quote">
          <span>“An agent without a flight recorder is a rumour with an API key.”</span>
          <span>FLT-000 · internal field note</span>
        </div>
      </section>

      <section className="login-right">
        <div className="login-card">
          <div style={{ marginBottom: 18 }}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              Secure entry
            </div>
            <h2>Sign in to Fleet Command.</h2>
            <p>Google in production. One click in the demo — the data is real, the API keys are not required.</p>
          </div>

          {err && <div className="login-error">{err}</div>}

          {googleEnabled ? (
            <a className="google-btn" href="/api/auth/google/start">
              <GoogleMark />
              Continue with Google
            </a>
          ) : (
            <button className="google-btn" onClick={demo} disabled={loading}>
              <GoogleMark />
              Continue with Google
              <span className="badge" style={{ marginLeft: 4 }}>
                demo
              </span>
            </button>
          )}

          {demoEnabled ? (
            <>
              <div className="login-div">or</div>
              <button className="btn btn-primary btn-lg btn-block" onClick={demo} disabled={loading}>
                <Icon name="play" size={15} />
                {loading ? 'Spooling up…' : 'Enter the demo fleet'}
              </button>
              <div className="login-fine">
                Demo mode creates a local workspace with six seeded agents, live synthetic telemetry and real persistence. No email, no card.
                {googleEnabled ? '' : ' Set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET to turn on the real Google button.'}
                <br />
                <br />
                Free plan includes the first three lessons. Fleet Pro unlocks the academy, unlimited agents and the full recorder.
              </div>
            </>
          ) : (
            <div className="login-fine" style={{ marginTop: 18 }}>
              This deployment is restricted to Google accounts. Demo sessions are disabled by the operator. Sign in with the Google button above to
              continue.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
