'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFleet } from '@/components/providers/FleetProvider.client';
import { NAV } from './nav';
import Icon from '@/components/ui/Icons';
import { LESSONS } from '@/lib/curriculum';

export default function CommandPalette() {
  const { paletteOpen, setPaletteOpen, agents, openRun, pushToast, startTour, theme, setTheme, plan } = useFleet();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (paletteOpen) {
      setQ('');
      setActive(0);
      setTimeout(() => inputRef.current && inputRef.current.focus(), 30);
    }
  }, [paletteOpen]);

  const commands = useMemo(() => {
    const list = [];
    NAV.filter((n) => n.href).forEach((n) => {
      list.push({ group: 'Navigate', label: n.label, hint: n.href, icon: n.icon, run: () => router.push(n.href) });
    });
    list.push({ group: 'Actions', label: 'Create a new agent', hint: 'Studio', icon: 'plus', run: () => router.push('/agents/new') });
    list.push({ group: 'Actions', label: 'Open the wind tunnel', hint: 'Playground', icon: 'playground', run: () => router.push('/playground') });
    list.push({ group: 'Actions', label: 'Take the product tour', hint: '60s', icon: 'help', run: () => startTour() });
    list.push({
      group: 'Actions',
      label: theme === 'dark' ? 'Switch to paper (light) theme' : 'Switch to night (dark) theme',
      hint: 'Theme',
      icon: theme === 'dark' ? 'sun' : 'moon',
      run: () => setTheme(theme === 'dark' ? 'light' : 'dark')
    });
    agents.slice(0, 6).forEach((a) =>
      list.push({ group: 'Agents', label: a.name, hint: a.model, icon: 'agents', run: () => router.push('/agents/' + a.id) })
    );
    LESSONS.slice(0, 6).forEach((l) =>
      list.push({
        group: 'Flight school',
        label: l.title,
        hint: l.access === 'pro' && plan !== 'pro' ? 'Pro' : l.minutes + 'm',
        icon: 'academy',
        run: () => router.push('/academy/' + l.slug)
      })
    );
    return list;
  }, [agents, plan, router, setTheme, startTour, theme]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return commands;
    return commands.filter((c) => (c.label + ' ' + c.hint + ' ' + c.group).toLowerCase().includes(needle));
  }, [commands, q]);

  useEffect(() => {
    setActive(0);
  }, [q]);

  if (!paletteOpen) return null;

  function go(cmd) {
    setPaletteOpen(false);
    if (cmd) cmd.run();
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(filtered[active]);
    } else if (e.key === 'Escape') {
      setPaletteOpen(false);
    }
  }

  let lastGroup = null;
  return (
    <div
      className="scrim"
      style={{ paddingTop: '12vh', alignItems: 'flex-start' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setPaletteOpen(false);
      }}
    >
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="palette-input">
          <Icon name="search" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Jump to a page, agent, lesson or action…"
            aria-label="Search commands"
          />
          <span className="kbd">ESC</span>
        </div>
        <div className="palette-list">
          {filtered.length === 0 && <div className="empty" style={{ padding: 26 }}>No match. Try “agents”, “lesson” or “theme”.</div>}
          {filtered.map((cmd, i) => {
            const header = cmd.group !== lastGroup ? cmd.group : null;
            lastGroup = cmd.group;
            return (
              <div key={cmd.group + cmd.label + i}>
                {header && <div className="palette-group">{header}</div>}
                <div
                  className={'palette-item' + (i === active ? ' active' : '')}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(cmd)}
                  role="button"
                  tabIndex={-1}
                >
                  <span className="picon">
                    <Icon name={cmd.icon} />
                  </span>
                  {cmd.label}
                  <span className="pmeta">{cmd.hint}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
