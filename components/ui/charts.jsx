'use client';

import { useId } from 'react';

const TONE = {
  signal: 'var(--signal)',
  mint: 'var(--mint)',
  amber: 'var(--amber)',
  rose: 'var(--rose)',
  blue: 'var(--blue)',
  violet: 'var(--violet)',
  ink: 'var(--ink-2)'
};

export function Sparkline({ data, color = 'signal', width = 62, height = 20, fill = false, className }) {
  const id = useId().replace(/:/g, '');
  const values = (data || []).filter((n) => Number.isFinite(Number(n))).map(Number);
  if (values.length < 2) {
    return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden="true" />;
  }
  const max = Math.max(...values, 0.0001);
  const min = Math.min(...values);
  const range = max - min || 1;
  const step = (width - 2) / (values.length - 1);
  const pts = values.map((v, i) => `${(1 + i * step).toFixed(1)},${(height - 2 - ((v - min) / range) * (height - 4)).toFixed(1)}`);
  const stroke = TONE[color] || color;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden="true">
      {fill && (
        <>
          <defs>
            <linearGradient id={`sg${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity=".28" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`1,${height - 1} ${pts.join(' ')} ${width - 1},${height - 1}`} fill={`url(#sg${id})`} />
        </>
      )}
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke={stroke}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function AreaChart({
  data,
  color = 'signal',
  height = 150,
  projection,
  label,
  showGrid = true,
  showLast = true,
  fillOpacity = 0.18,
  points = true
}) {
  const id = useId().replace(/:/g, '');
  const values = (data || []).map(Number).filter((n) => Number.isFinite(n));
  const stroke = TONE[color] || color;
  if (values.length < 2) {
    return <div className="chart-empty">Collecting telemetry…</div>;
  }
  const w = 600;
  const h = height;
  const pad = 10;
  const max = Math.max(...values, projection ? projection.value : 0, 0.001);
  const step = (w - pad * 2) / (values.length - 1);
  const pointStr = values
    .map((v, i) => `${(pad + i * step).toFixed(1)},${(h - pad - (v / max) * (h - pad * 2)).toFixed(1)}`)
    .join(' ');
  const lastX = pad + (values.length - 1) * step;
  const lastY = h - pad - (values[values.length - 1] / max) * (h - pad * 2);
  const area = `${pad},${h - pad} ${pointStr} ${lastX},${h - pad}`;
  const dots = points
    ? values
        .map((v, i) => (i === values.length - 1 ? <circle key={i} cx={pad + i * step} cy={h - pad - (v / max) * (h - pad * 2)} r="2.6" fill={stroke} stroke="var(--panel)" strokeWidth="1.6" /> : null))
        .filter(Boolean)
    : [];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" className="chart" role="img" aria-label={label || 'chart'}>
      <defs>
        <linearGradient id={`ag${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={fillOpacity} />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      {showGrid &&
        [0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={pad} y1={pad + f * (h - pad * 2)} x2={w - pad} y2={pad + f * (h - pad * 2)} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="var(--line-2)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <polygon points={area} fill={`url(#ag${id})`} />
      <polyline points={pointStr} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {projection && (
        <line
          x1={lastX}
          y1={lastY}
          x2={w - 4}
          y2={h - pad - (projection.value / max) * (h - pad * 2)}
          stroke="var(--amber)"
          strokeWidth="1.3"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {showLast && <circle cx={lastX} cy={lastY} r="3" fill={stroke} stroke="var(--panel)" strokeWidth="2" />}
      {dots}
    </svg>
  );
}

export function MultiLine({ series, height = 150, label }) {
  const id = useId().replace(/:/g, '');
  const all = series.flatMap((s) => s.data || []);
  if (!series.length || all.length < 2) return <div className="chart-empty">Collecting telemetry…</div>;
  const w = 600;
  const h = height;
  const pad = 10;
  const max = Math.max(...all, 1);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" className="chart" role="img" aria-label={label || 'chart'}>
      <defs>
        {series.map((s, i) => (
          <linearGradient key={i} id={`ml${id}${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={TONE[s.color] || s.color} stopOpacity=".2" />
            <stop offset="100%" stopColor={TONE[s.color] || s.color} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={pad} y1={pad + f * (h - pad * 2)} x2={w - pad} y2={pad + f * (h - pad * 2)} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
      ))}
      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="var(--line-2)" vectorEffect="non-scaling-stroke" />
      {series.map((s, si) => {
        const vals = (s.data || []).map(Number);
        const step = (w - pad * 2) / Math.max(1, vals.length - 1);
        const pts = vals.map((v, i) => `${(pad + i * step).toFixed(1)},${(h - pad - (v / max) * (h - pad * 2)).toFixed(1)}`).join(' ');
        const area = `${pad},${h - pad} ${pts} ${pad + (vals.length - 1) * step},${h - pad}`;
        return (
          <g key={si}>
            <polygon points={area} fill={`url(#ml${id}${si})`} />
            <polyline points={pts} fill="none" stroke={TONE[s.color] || s.color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </g>
        );
      })}
    </svg>
  );
}

export function BarRows({ items, height = 6, gap = 12, suffix = '' }) {
  const max = Math.max(...items.map((i) => Number(i.value) || 0), 1);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap }}>
      {items.map((item, i) => (
        <div className="meter-row" key={i} style={{ padding: 0 }}>
          <span className="mlabel" title={item.label}>
            {item.label}
          </span>
          <span className="mtrack" style={{ height }}>
            <i style={{ width: `${Math.max(1, ((Number(item.value) || 0) / max) * 100)}%`, background: TONE[item.color] || item.color || 'var(--signal)' }} />
          </span>
          <span className="mval">
            {item.display !== undefined ? item.display : Number(item.value || 0).toLocaleString()}
            {suffix}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Donut({ segments, size = 132, thickness = 18, center, label }) {
  const total = segments.reduce((s, seg) => s + (Number(seg.value) || 0), 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label || 'distribution'}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={thickness} />
        {segments.map((seg, i) => {
          const frac = (Number(seg.value) || 0) / total;
          const dash = frac * c;
          const el = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={TONE[seg.color] || seg.color}
              strokeWidth={thickness}
              strokeDasharray={`${Math.max(0, dash - 2)} ${c}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              strokeLinecap="butt"
            />
          );
          offset += dash;
          return el;
        })}
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1
        }}
      >
        <span style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em' }}>{center !== undefined ? center : total}</span>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 8, letterSpacing: '0.14em', color: 'var(--ink-3)', textTransform: 'uppercase' }}>{label || 'runs'}</span>
      </div>
    </div>
  );
}

export function Histogram({ values, buckets = 5, unit = 's' }) {
  const nums = (values || []).map(Number).filter((n) => Number.isFinite(n));
  if (!nums.length) return <div className="chart-empty">No finished runs yet</div>;
  const max = Math.max(...nums);
  const size = Math.max(1, Math.ceil(max / buckets));
  const counts = new Array(buckets).fill(0);
  nums.forEach((v) => {
    counts[Math.min(buckets - 1, Math.floor(v / size))] += 1;
  });
  const peak = Math.max(...counts, 1);
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 110 }}>
        {counts.map((c, i) => (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: c ? 'var(--ink-2)' : 'var(--ink-4)' }}>{c}</span>
            <div
              style={{
                width: '100%',
                height: `${Math.max(2, (c / peak) * 86)}%`,
                background: c === peak ? 'var(--signal)' : 'var(--panel-3)',
                borderRadius: '3px 3px 0 0',
                minHeight: 2
              }}
            />
          </div>
        ))}
      </div>
      <div className="axis-labels" style={{ marginTop: 7 }}>
        {counts.map((_, i) => (
          <span key={i}>
            {i * size}
            {unit}
          </span>
        ))}
        <span>
          {buckets * size}
          {unit}+
        </span>
      </div>
    </div>
  );
}

export function Heatmap({ rows, tools }) {
  let max = 1;
  rows.forEach((r) => tools.forEach((t) => (max = Math.max(max, Number(r.values[t]) || 0))));
  return (
    <div className="heatmap" style={{ gridTemplateColumns: `110px repeat(${tools.length}, 1fr)` }}>
      <div />
      {tools.map((t) => (
        <div key={t} className="heat-label" style={{ justifyContent: 'center' }}>
          {t.replace('_', ' ')}
        </div>
      ))}
      {rows.map((row, ri) => (
        <div key={ri} style={{ display: 'contents' }}>
          <div className="heat-label" title={row.label}>
            {row.label}
          </div>
          {tools.map((t) => {
            const v = Number(row.values[t]) || 0;
            const alpha = v ? 0.12 + (v / max) * 0.6 : 0;
            return (
              <div
                key={t}
                className="heat-cell"
                style={{
                  background: v ? `color-mix(in srgb, var(--rose) ${Math.round(alpha * 100)}%, transparent)` : 'var(--panel-2)',
                  color: v ? (alpha > 0.42 ? '#fff' : 'var(--rose)') : 'var(--ink-4)',
                  border: v ? '1px solid color-mix(in srgb, var(--rose) 30%, transparent)' : '1px solid transparent'
                }}
                title={`${row.label} · ${t}: ${v}`}
              >
                {v || '·'}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function ProgressRing({ value, size = 92, stroke = 6, color = 'signal', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={TONE[color] || color}
          strokeWidth={stroke}
          strokeDasharray={`${(pct / 100) * c} ${c}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray .5s ease' }}
        />
      </svg>
      {children}
    </div>
  );
}

const TONES = ['var(--signal)', 'var(--mint)', 'var(--blue)', 'var(--violet)', 'var(--amber)'];

export function RadarScope({ agents = [], runs = [], onSelect }) {
  const liveByAgent = {};
  runs.filter((r) => r.status === 'running').forEach((r) => {
    liveByAgent[r.agentId] = (liveByAgent[r.agentId] || 0) + 1;
  });
  const blips = agents.map((agent, i) => {
    const active = liveByAgent[agent.id] || 0;
    const angle = (i * 137.508 + 24) * (Math.PI / 180);
    const seed = [...agent.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
    const radius = active ? 0.36 + ((seed % 22) / 100) : 0.5 + ((seed % 34) / 100);
    const x = 50 + Math.cos(angle) * radius * 72;
    const y = 50 + Math.sin(angle) * radius * 72;
    return { agent, active, x, y, color: TONES[i % TONES.length] };
  });
  return (
    <div className="radar" role="img" aria-label="Live fleet radar">
      <svg className="grid" viewBox="0 0 100 100" aria-hidden="true">
        {[16, 28, 40].map((r) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeDasharray="1.2 2" strokeWidth="0.35" />
        ))}
        <line x1="50" y1="6" x2="50" y2="94" stroke="var(--line)" strokeWidth="0.35" />
        <line x1="6" y1="50" x2="94" y2="50" stroke="var(--line)" strokeWidth="0.35" />
        <line x1="18" y1="18" x2="82" y2="82" stroke="var(--line)" strokeWidth="0.25" />
        <line x1="82" y1="18" x2="18" y2="82" stroke="var(--line)" strokeWidth="0.25" />
        {[0, 90, 180, 270].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <text
              key={deg}
              x={50 + Math.cos(rad) * 45}
              y={50 + Math.sin(rad) * 45 + 1}
              fill="var(--ink-4)"
              fontSize="2.4"
              fontFamily="var(--mono)"
              textAnchor="middle"
            >
              {String(deg).padStart(3, '0')}
            </text>
          );
        })}
      </svg>
      <div className="sweep" />
      <span className="core" />
      {blips.map(({ agent, active, x, y, color }) => (
        <button
          key={agent.id}
          className={'blip' + (active ? ' live' : '')}
          style={{ left: x + '%', top: y + '%', background: color, color, boxShadow: active ? `0 0 14px ${color}` : 'none' }}
          onClick={() => onSelect && onSelect(agent)}
          title={`${agent.name} — ${active ? active + ' run(s) live' : 'idle'}`}
          aria-label={`${agent.name}, ${active ? 'running' : 'idle'}`}
        />
      ))}
    </div>
  );
}
