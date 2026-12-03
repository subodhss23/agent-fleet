'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { NAV, crumbFor } from './nav';
import Icon, { BrandMark } from '@/components/ui/Icons';
import { TOTAL_MINUTES, LESSONS } from '@/lib/curriculum';

export default function Shell({ children }) {
  const { user, plan, progress, kpis, connected, theme, setTheme, openPalette, startTour, openPro, settings } = useFleet();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const titles = {
      '/deck': 'Deck',
      '/agents': 'Hangar',
      '/runs': 'Runs & black box',
      '/analytics': 'Telemetry',
      '/academy': 'Flight school',
      '/playground': 'Wind tunnel',
      '/library': 'Library',
      '/approvals': 'Approvals',
      '/budgets': 'Budgets & chargeback',
      '/audit': 'Audit log',
      '/settings': 'Settings'
    };
    if (titles[pathname]) document.title = titles[pathname] + ' — Agent Fleet';
  }, [pathname]);

  const done = Object.values(progress || {}).filter((p) => p.status === 'complete').length;
  const pct = Math.round((done / LESSONS.length) * 100);
  const isPro = plan === 'pro' || plan === 'team';
  const pending = kpis?.pending || 0;
  const workspace = settings?.workspaceName || 'Fleet Command';

  async function logout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      /* ignore */
    }
    router.push('/login');
    router.refresh();
  }

  return (
    <>
      <div className="app-shell">
        {menuOpen && <div className="sidebar-scrim" onClick={() => setMenuOpen(false)} />}
        <aside className={'sidebar' + (menuOpen ? ' open' : '')}>
          <div className="brand">
            <BrandMark size={26} />
            <div>
              <div className="brand-word">
                AGENT <span>FLEET</span>
              </div>
              <div className="brand-sub">Mission control</div>
            </div>
            <span className="brand-version">v2</span>
          </div>
          <div className="workspace">
            <span className="workspace-badge">FC</span>
            <div style={{ minWidth: 0 }}>
              <div className="workspace-name">{workspace}</div>
              <div className="workspace-meta">
                {isPro ? 'FLEET PRO' : 'RECRUIT PLAN'} · {kpis?.running || 0} LIVE
              </div>
            </div>
            <Icon name="chevronDown" size={12} className="chev" />
          </div>
          <nav className="nav" aria-label="Primary">
            {NAV.map((item, i) => {
              if (item.section) return <div key={'s' + i} className="nav-label">{item.section}</div>;
              const active = pathname === item.href || pathname.startsWith(item.href + '/');
              let badge = null;
              if (item.badge === 'pending' && pending > 0) badge = <span className="nav-badge hot">{pending}</span>;
              if (pathname === item.href && item.href === '/runs' && kpis?.running > 0) {
                badge = <span className="nav-badge hot">{kpis.running}</span>;
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={'nav-item' + (active ? ' active' : '')}
                  data-tour={item.href === '/agents' ? 'nav-agents' : item.href === '/academy' ? 'nav-academy' : undefined}
                >
                  <Icon name={item.icon} />
                  {item.label}
                  {badge}
                </Link>
              );
            })}
          </nav>
          <div className="sb-foot">
            <div className="plan-card">
              <div className="plan-card-top">
                <span className="plan-name">{isPro ? 'Fleet Pro' : 'Recruit plan'}</span>
                <span className="plan-count">
                  {done}/{LESSONS.length} lessons
                </span>
              </div>
              <div className="plan-track">
                <i style={{ width: Math.max(3, pct) + '%' }} />
              </div>
              {isPro ? (
                <div className="plan-link">
                  <b>Full flight plan</b>
                  <span className="signal">✓</span>
                </div>
              ) : (
                <div className="plan-link">
                  <span>3 lessons free · {TOTAL_MINUTES} min total</span>
                  <button
                    type="button"
                    className="link"
                    style={{ background: 'none', border: 0, fontSize: 11.5, fontWeight: 600 }}
                    onClick={() => openPro('Upgrade to unlock the full flight plan.')}
                  >
                    Unlock
                  </button>
                </div>
              )}
            </div>
            <div className="user-row">
              <span className="avatar">{user?.avatar || 'DP'}</span>
              <div style={{ minWidth: 0 }}>
                <div className="user-name">{user?.name || 'Demo Pilot'}</div>
                <div className="user-meta">{isPro ? 'PRO' : 'FREE'} · {user?.email || ''}</div>
              </div>
              <button className="logout" onClick={logout} title="Sign out" aria-label="Sign out">
                <Icon name="logout" size={14} />
              </button>
            </div>
          </div>
        </aside>
        <div className="main">
          <header className="topbar">
            <button className="icon-btn menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open navigation">
              <Icon name="menu" />
            </button>
            <div className="crumb">
              <span>FLEET</span>
              <span style={{ color: 'var(--ink-4)' }}>/</span>
              <b>{crumbFor(pathname)}</b>
            </div>
            <div className="topbar-spacer" />
            <div className="topbar-actions">
              <span className={'live-pill' + (connected ? '' : ' off')} title={connected ? 'SSE stream connected' : 'Reconnecting to telemetry'}>
                <i />
                {connected ? 'LIVE' : 'SYNC'}
              </span>
              <button className="search-trigger" onClick={openPalette} data-tour="palette" aria-label="Open command palette">
                <Icon name="search" />
                <span>Jump to…</span>
                <span className="kbd">⌘K</span>
              </button>
              <button
                className="icon-btn"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                data-tour="theme"
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Paper chart (light)' : 'Night shift (dark)'}
              >
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
              </button>
              <button className="icon-btn" onClick={startTour} aria-label="Take the tour" title="Replay the tour">
                <Icon name="help" />
              </button>
              <Link href="/settings" className="avatar" style={{ width: 30, height: 30 }} title="Account settings">
                {user?.avatar || 'DP'}
              </Link>
            </div>
          </header>
          <div className="page-scroll">{children}</div>
        </div>
      </div>
    </>
  );
}
