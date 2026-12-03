import Link from 'next/link';

export const metadata = { title: 'Lost — Agent Fleet' };

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: 'var(--bg)',
        color: 'var(--ink)'
      }}
    >
      <div style={{ maxWidth: 440, textAlign: 'center' }}>
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 10,
            letterSpacing: '.18em',
            textTransform: 'uppercase',
            color: 'var(--signal)',
            marginBottom: 12
          }}
        >
          Telemetry lost · 404
        </div>
        <h1 style={{ fontSize: 34, letterSpacing: '-.03em', fontWeight: 600, marginBottom: 10 }}>Off the scope.</h1>
        <p style={{ color: 'var(--ink-2)', fontSize: 13.5, lineHeight: 1.6, marginBottom: 20 }}>
          That route, run or agent does not exist — or it was archived and the link is lying to you. The deck is still where you left it.
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <Link href="/deck" className="btn btn-primary">
            Back to the deck
          </Link>
          <Link href="/agents" className="btn">
            Open the hangar
          </Link>
        </div>
      </div>
    </main>
  );
}
