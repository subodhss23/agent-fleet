import Icon from './Icons';
import { Sparkline } from './charts';
import { money, compact } from '@/lib/format';

const STATUS_LABEL = {
  running: 'running',
  queued: 'queued',
  success: 'green',
  failed: 'failed',
  killed: 'killed',
  cancelled: 'cancelled',
  paused: 'paused',
  pending_approval: 'approval'
};

export function Status({ status, quiet = false }) {
  const label = STATUS_LABEL[status] || status;
  return (
    <span className={'status ' + status}>
      <i />
      {label}
    </span>
  );
}

export function Health({ value, showTrack = true }) {
  const v = Math.round(Number(value) || 0);
  const tone = v >= 90 ? 'var(--mint)' : v >= 70 ? 'var(--amber)' : 'var(--rose)';
  return (
    <span className="health" title={`Health ${v}%`}>
      {showTrack && (
        <span className="track">
          <i style={{ width: v + '%', background: tone }} />
        </span>
      )}
      <span style={{ color: tone }}>{v}%</span>
    </span>
  );
}

export function Panel({ title, icon, meta, action, children, className = '', flush = false, bodyClass = '' }) {
  return (
    <section className={'panel ' + className}>
      {title && (
        <header className="panel-head">
          <div className="panel-title">
            {icon && <Icon name={icon} size={13} />}
            {title}
          </div>
          <div className="row" style={{ gap: 10 }}>
            {meta && <span className="panel-meta">{meta}</span>}
            {action}
          </div>
        </header>
      )}
      <div className={flush ? bodyClass : 'panel-body ' + bodyClass}>{children}</div>
    </section>
  );
}

export function PageHead({ eyebrow, title, lede, actions, children }) {
  return (
    <header className="page-head">
      <div style={{ minWidth: 0, flex: '1 1 460px' }}>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
        {children}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}

export function SectionHead({ children, meta, action }) {
  return (
    <div className="section-head">
      <h2>{children}</h2>
      <div className="row" style={{ gap: 10 }}>
        {meta && <span className="meta">{meta}</span>}
        {action}
      </div>
    </div>
  );
}

export function Kpi({ label, value, sub, delta, tone, spark, bar, icon, tour }) {
  return (
    <div className="kpi" data-tour={tour}>
      <div className="kpi-label">
        {icon && <Icon name={icon} size={11} />}
        {label}
      </div>
      <div className="kpi-value">
        {value}
        {sub !== undefined && <small>{sub}</small>}
      </div>
      {(delta || spark) && (
        <div className="kpi-foot">
          <span className={'kpi-delta ' + (tone || '')}>{delta}</span>
          {spark && <Sparkline data={spark} color={tone === 'down' ? 'rose' : 'signal'} width={54} height={16} />}
        </div>
      )}
      {bar !== undefined && (
        <div className="kpi-bar">
          <i style={{ width: Math.max(0, Math.min(100, bar)) + '%' }} />
        </div>
      )}
    </div>
  );
}

export function Empty({ icon = 'activity', title, body, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={18} />
      </div>
      <b>{title}</b>
      {body && <p>{body}</p>}
      {action}
    </div>
  );
}

export function Tag({ children, tone }) {
  return <span className={'tag ' + (tone || '')}>{children}</span>;
}

export function Meter({ label, value, max, color = 'signal', display, title }) {
  const pct = Math.max(0, Math.min(100, (Number(value) / Math.max(1, Number(max))) * 100));
  return (
    <div className="meter-row" title={title || `${label}: ${display || value}`}>
      <span className="mlabel">{label}</span>
      <span className="mtrack">
        <i style={{ width: pct + '%', background: `var(--${color === 'signal' ? 'signal' : color})` }} />
      </span>
      <span className="mval">{display !== undefined ? display : compact(value)}</span>
    </div>
  );
}

export function ModelTag({ model, color }) {
  return (
    <span className="tag" title={model}>
      <span style={{ width: 5, height: 5, borderRadius: 2, background: color || 'var(--signal)' }} />
      {model}
    </span>
  );
}

export function Money({ value, digits }) {
  return <span className="num mono">{money(value, digits)}</span>;
}

export function SectionLabel({ children }) {
  return <div className="panel-title" style={{ marginBottom: 10 }}>{children}</div>;
}
