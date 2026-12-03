'use client';

import { useFleet } from '@/components/providers/FleetProvider.client';

export default function Toasts() {
  const { toasts } = useFleet();
  if (!toasts.length) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={'toast ' + (t.tone === 'err' ? 'err' : t.tone === 'warn' ? 'warn' : '')}>
          <i className="toast-dot" style={{ marginTop: 5 }} />
          <div>
            {t.msg}
            {t.code && <span className="code">{t.code}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}
