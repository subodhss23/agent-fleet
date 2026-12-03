'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icons';

export function Modal({ open, onClose, title, sub, children, footer, wide, narrow, className = '' }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose && onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!mounted || !open) return null;
  return createPortal(
    <div
      className="scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose && onClose();
      }}
    >
      <div className={'modal ' + (wide ? 'wide ' : narrow ? 'narrow ' : '') + className} role="dialog" aria-modal="true" aria-label={title || 'Dialog'}>
        {(title || sub) && (
          <div className="modal-head">
            <div>
              {title && <h3>{title}</h3>}
              {sub && <p>{sub}</p>}
            </div>
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              <Icon name="x" />
            </button>
          </div>
        )}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function CopyButton({ text, label = 'Copy', className = 'btn btn-sm' }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text || '');
      } else {
        const ta = document.createElement('textarea');
        ta.value = text || '';
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch (e) {
      /* ignore */
    }
  }
  return (
    <button type="button" className={className} onClick={copy} title={label}>
      <Icon name={done ? 'check' : 'copy'} size={12} />
      {done ? 'Copied' : label}
    </button>
  );
}

export function Toggle({ on, onChange, label, disabled }) {
  return (
    <button
      type="button"
      className={'switch' + (on ? ' on' : '')}
      onClick={() => !disabled && onChange && onChange(!on)}
      role="switch"
      aria-checked={!!on}
      aria-label={label || 'toggle'}
      disabled={disabled}
    >
      <i />
    </button>
  );
}

export function Segmented({ options, value, onChange, size }) {
  return (
    <div className="seg" role="tablist">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={value === opt.value ? 'on' : ''}
          onClick={() => onChange(opt.value)}
          role="tab"
          aria-selected={value === opt.value}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, autoFocus }) {
  return (
    <div className="search-input">
      <Icon name="search" size={14} />
      <input
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || 'Search…'}
        autoFocus={autoFocus}
        aria-label={placeholder || 'Search'}
      />
    </div>
  );
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function RichText({ text, className = 'result-box' }) {
  if (!text) return null;
  const html = escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/^### (.+)$/gm, '<strong>$1</strong>')
    .replace(/^## (.+)$/gm, '<strong>$1</strong>');
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

// Simple LCS line diff — intended for prompts (hundreds of lines, not megabytes).
export function lineDiff(oldText, newText) {
  const a = String(oldText || '').split('\n');
  const b = String(newText || '').split('\n');
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'rm', text: a[i] });
      i++;
    } else {
      out.push({ type: 'add', text: b[j] });
      j++;
    }
  }
  while (i < n) out.push({ type: 'rm', text: a[i++] });
  while (j < m) out.push({ type: 'add', text: b[j++] });
  return out;
}

export function Diff({ before, after, limit = 400 }) {
  const rows = lineDiff(before, after).filter((r) => r.type !== 'same' || false);
  const shown = rows.slice(0, limit);
  if (!shown.length) return <div className="notice">No changes in this range.</div>;
  return (
    <div className="diff">
      {shown.map((row, i) => (
        <div key={i} className={row.type}>
          {(row.type === 'add' ? '+ ' : row.type === 'rm' ? '− ' : '  ') + row.text}
        </div>
      ))}
    </div>
  );
}

export function Time({ iso }) {
  if (!iso) return <span className="mono">—</span>;
  return <span className="mono">{new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>;
}
