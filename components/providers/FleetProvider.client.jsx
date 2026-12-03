'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ANALYTICS_KEY, capture, identify } from '@/lib/analytics';
import Toasts from '@/components/shell/Toasts.client';
import CommandPalette from '@/components/shell/CommandPalette.client';
import Tour from '@/components/shell/Tour.client';
import RunModal from '@/components/agents/RunModal.client';
import UpgradeModal from '@/components/shell/UpgradeModal.client';

const FleetContext = createContext(null);
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

export function useFleet() {
  const ctx = useContext(FleetContext);
  if (!ctx) throw new Error('useFleet must be used inside FleetProvider');
  return ctx;
}

export default function FleetProvider({ user: serverUser, initialSnapshot, progress: serverProgress, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [connected, setConnected] = useState(false);
  const [user, setUser] = useState(serverUser);
  const [progress, setProgress] = useState(serverProgress || {});
  const [toasts, setToasts] = useState([]);
  const [theme, setThemeState] = useState('dark');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);
  const [proReason, setProReason] = useState(null);
  const [runAgentId, setRunAgentId] = useState(null);
  const seq = useRef(1);

  const pushToast = useCallback((msg, tone = 'ok', code) => {
    const id = 't' + seq.current++;
    setToasts((t) => [...t, { id, msg, tone, code }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4600);
  }, []);

  // ---- theme -----------------------------------------------------------
  useEffect(() => {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem('af.theme') : null;
    const initial = stored || document.documentElement.dataset.theme || 'dark';
    setThemeState(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  const setTheme = useCallback(
    (next) => {
      setThemeState(next);
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem('af.theme', next);
      } catch (e) {
        /* ignore */
      }
      capture('theme_changed', { theme: next });
    },
    []
  );

  // ---- live snapshot ---------------------------------------------------
  useEffect(() => {
    let es;
    let retry;
    function connect() {
      es = new EventSource('/api/stream');
      es.onopen = () => setConnected(true);
      es.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data && data.t === 'snap') {
            setSnapshot(data);
            setConnected(true);
          }
        } catch (err) {
          /* ignore malformed frame */
        }
      };
      es.onerror = () => {
        setConnected(false);
        es.close();
        retry = setTimeout(connect, 4000);
      };
    }
    connect();
    return () => {
      clearTimeout(retry);
      es && es.close();
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      const data = await res.json();
      if (data && data.t === 'snap') setSnapshot(data);
    } catch (e) {
      /* ignore */
    }
  }, []);

  const markLesson = useCallback(
    async (slug, score, minutes) => {
      try {
        const res = await fetch('/api/lessons/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug, score, minutes, complete: true })
        });
        const data = await res.json();
        if (data.ok) {
          setProgress(data.progress || {});
          pushToast('Lesson stamped. That is one more in the log.', 'ok');
          capture('lesson_completed', { slug, score });
          return true;
        }
        if (data.error === 'AF-4030') {
          setProReason('This lesson is in the Pro flight plan.');
          setProOpen(true);
        } else {
          pushToast(data.message || 'Could not save progress', 'err', data.error);
        }
      } catch (e) {
        pushToast('Network hiccup — try again', 'err');
      }
      return false;
    },
    [pushToast]
  );

  const upgrade = useCallback(async () => {
    try {
      capture('upgrade_clicked', { plan: 'pro', reason: proReason || 'paywall' });
      const res = await fetch('/api/billing/upgrade', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const data = await res.json();
      if (!data.ok) {
        pushToast(data.message || 'Checkout unavailable', 'err', data.error);
        return false;
      }
      if (data.url) {
        window.location.href = data.url;
        return true;
      }
      setUser((u) => ({ ...u, plan: 'pro' }));
      setProOpen(false);
      pushToast('Fleet Pro unlocked. All 12 lessons are yours.', 'ok');
      capture('upgrade_completed', { plan: 'pro', demo: true });
      router.refresh();
      return true;
    } catch (e) {
      pushToast('Network hiccup — try again', 'err');
      return false;
    }
  }, [proReason, pushToast, router]);

  const openPro = useCallback((reason) => {
    setProReason(reason || null);
    setProOpen(true);
  }, []);

  const openRun = useCallback((agent) => {
    setRunAgentId(typeof agent === 'string' ? agent : agent.id);
  }, []);

  const openPalette = useCallback(() => setPaletteOpen(true), []);
  const startTour = useCallback(() => {
    setTourOpen(true);
    capture('tour_started', {});
  }, []);

  // ---- command palette shortcut ---------------------------------------
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === 'Escape') setPaletteOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // ---- first-run tour --------------------------------------------------
  useEffect(() => {
    if (window.localStorage.getItem('af.tour.v2')) return;
    if (!pathname || !pathname.startsWith('/deck')) return;
    if (window.innerWidth < 960) return;
    const t = setTimeout(() => setTourOpen(true), 1100);
    return () => clearTimeout(t);
  }, [pathname]);

  const closeTour = useCallback(() => {
    setTourOpen(false);
    try {
      window.localStorage.setItem('af.tour.v2', '1');
    } catch (e) {
      /* ignore */
    }
  }, []);

  // ---- analytics --------------------------------------------------------
  useEffect(() => {
    if (!ANALYTICS_KEY || typeof window === 'undefined') return;
    if (window.posthog) return;
    window.posthog = window.posthog || [];
    const queue = window.posthog;
    const s = document.createElement('script');
    s.src = POSTHOG_HOST + '/static/array.js';
    s.async = true;
    s.dataset.posthog = '1';
    s.onload = () => {
      if (window.posthog && window.posthog.init) {
        window.posthog.init(ANALYTICS_KEY, {
          api_host: POSTHOG_HOST,
          person_profiles: 'identified_only',
          capture_pageview: false,
          persistence: 'localStorage+cookie'
        });
        if (queue.__captured) queue.__captured.forEach(([ev, props]) => window.posthog.capture(ev, props));
      }
    };
    document.head.appendChild(s);
  }, []);

  useEffect(() => {
    if (!user) return;
    identify(user);
    capture('$pageview', { path: pathname });
  }, [pathname, user]);

  const plan = user && user.plan ? user.plan : 'free';

  const value = useMemo(
    () => ({
      snapshot,
      agents: snapshot?.agents || [],
      runs: snapshot?.runs || [],
      kpis: snapshot?.kpis || {},
      series: snapshot?.series || {},
      settings: snapshot?.settings || {},
      activity: snapshot?.activity || [],
      alerts: snapshot?.alerts || [],
      findings: snapshot?.findings || [],
      decisions: snapshot?.decisions || [],
      connected,
      user,
      plan,
      progress,
      setProgress,
      toasts,
      pushToast,
      theme,
      setTheme,
      paletteOpen,
      setPaletteOpen,
      openPalette,
      tourOpen,
      setTourOpen,
      startTour,
      closeTour,
      proOpen,
      setProOpen,
      openPro,
      proReason,
      upgrade,
      openRun,
      runAgentId,
      setRunAgentId,
      markLesson,
      refresh
    }),
    [
      snapshot,
      connected,
      user,
      plan,
      progress,
      toasts,
      pushToast,
      theme,
      setTheme,
      paletteOpen,
      openPalette,
      tourOpen,
      startTour,
      closeTour,
      proOpen,
      openPro,
      proReason,
      upgrade,
      openRun,
      runAgentId,
      markLesson,
      refresh
    ]
  );

  return (
    <FleetContext.Provider value={value}>
      {children}
      <Toasts />
      <CommandPalette />
      <Tour />
      <RunModal />
      <UpgradeModal />
    </FleetContext.Provider>
  );
}
