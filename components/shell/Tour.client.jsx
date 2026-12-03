'use client';

import { useEffect, useMemo, useState } from 'react';
import { useFleet } from '@/components/providers/FleetProvider.client';

const STEPS = [
  {
    target: '[data-tour="kpis"]',
    title: 'Five numbers. One glance.',
    body: 'Live runs, fleet health, today’s burn, success rate and approvals waiting on you. If it is not here, it is in Telemetry.'
  },
  {
    target: '[data-tour="radar"]',
    title: 'The scope never sleeps.',
    body: 'Every agent is a blip. Bright means it is flying right now. Click a blip to open that agent’s file.'
  },
  {
    target: '[data-tour="nav-agents"]',
    title: 'Hangar: where agents live.',
    body: 'Create, edit, clone and archive. Every save is a version with a diff — prompts are production code here.'
  },
  {
    target: '[data-tour="nav-academy"]',
    title: 'Flight school, not a help center.',
    body: 'Twelve lessons that go from “what is a loop” to canarying prompts. First three are free. The drills put you in the Studio.'
  },
  {
    target: '[data-tour="new-agent"]',
    title: 'Start with a mission.',
    body: 'The Studio compiles your role, skills, tools and guardrails into one prompt you can actually read. No magic strings.'
  },
  {
    target: '[data-tour="palette"]',
    title: '⌘K is your seatbelt.',
    body: 'Jump anywhere, start a run, flip the theme or restart this tour. Works from every page.'
  },
  {
    target: '[data-tour="theme"]',
    title: 'Night shift or paper chart.',
    body: 'A real light theme, not an inverted one. Your eyes, your call. The preference sticks.'
  }
];

export default function Tour() {
  const { tourOpen, closeTour } = useFleet();
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);

  const step = STEPS[index];

  useEffect(() => {
    if (tourOpen) setIndex(0);
  }, [tourOpen]);

  useEffect(() => {
    if (!tourOpen) return;
    let timer;
    function measure() {
      const el = document.querySelector(step.target);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    }
    const el = document.querySelector(step.target);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    timer = setTimeout(measure, 360);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [tourOpen, index, step]);

  const position = useMemo(() => {
    if (!rect || typeof window === 'undefined') return { left: '50%', top: '18vh', transform: 'translateX(-50%)' };
    const cardW = 330;
    const margin = 16;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = rect.left + rect.width / 2 - cardW / 2;
    left = Math.max(margin, Math.min(vw - cardW - margin, left));
    const spaceBelow = vh - (rect.top + rect.height);
    let top = spaceBelow > 210 ? rect.top + rect.height + 14 : rect.top - 190;
    top = Math.max(70, Math.min(vh - 210, top));
    return { left, top };
  }, [rect]);

  if (!tourOpen) return null;
  const last = index === STEPS.length - 1;

  return (
    <>
      {rect && (
        <div
          className="tour-spotlight"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
        />
      )}
      <div className="tour-card" style={{ left: position.left, top: position.top }}>
        <button className="icon-btn tour-close" onClick={closeTour} aria-label="Skip tour">
          ✕
        </button>
        <div className="tour-step">
          Step {index + 1} / {STEPS.length}
        </div>
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        <div className="tour-foot">
          <div className="tour-dots">
            {STEPS.map((_, i) => (
              <i key={i} className={i === index ? 'on' : ''} />
            ))}
          </div>
          <button className="btn btn-sm btn-ghost" onClick={closeTour}>
            Skip
          </button>
          {index > 0 && (
            <button className="btn btn-sm" onClick={() => setIndex((i) => Math.max(0, i - 1))}>
              Back
            </button>
          )}
          <button
            className="btn btn-sm btn-primary"
            onClick={() => {
              if (last) closeTour();
              else setIndex((i) => i + 1);
            }}
          >
            {last ? 'Start flying' : 'Next'}
          </button>
        </div>
      </div>
    </>
  );
}
