'use client';

// One icon set, drawn on a 24px grid, 1.6 stroke. Crisp at 14–20px.
const PATHS = {
  deck: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12l5.5-3.2M12 3v2M21 12h-2M12 21v-2M3 12h2" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  agents: (
    <>
      <path d="M12 2.6l7.5 4.3v8.6L12 19.8l-7.5-4.3V6.9z" />
      <circle cx="12" cy="10" r="2.1" />
      <path d="M8.4 16c.5-1.9 1.8-2.9 3.6-2.9s3.1 1 3.6 2.9" />
    </>
  ),
  runs: (
    <>
      <path d="M2.5 12h4l2.2-6 3.2 12 2.4-8 1.7 2h5.5" />
      <circle cx="19.5" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  analytics: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ),
  academy: (
    <>
      <path d="M3 8.5l9-4 9 4-9 4-9-4z" />
      <path d="M6.5 10.2v4.4c0 1.6 2.5 2.9 5.5 2.9s5.5-1.3 5.5-2.9v-4.4" />
      <path d="M21 8.5v5" />
    </>
  ),
  playground: (
    <>
      <path d="M9 3h6M10 3v5.2L5.6 17a2.6 2.6 0 002.3 3.9h8.2a2.6 2.6 0 002.3-3.9L14 8.2V3" />
      <path d="M7.6 15.4h8.8" />
      <circle cx="10.5" cy="17.5" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="13.6" cy="19" r="0.7" fill="currentColor" stroke="none" />
    </>
  ),
  library: (
    <>
      <rect x="3" y="3" width="7.2" height="7.2" rx="1.2" />
      <rect x="13.8" y="3" width="7.2" height="7.2" rx="1.2" />
      <rect x="3" y="13.8" width="7.2" height="7.2" rx="1.2" />
      <path d="M14 20.6l3.2-6.4 3.2 6.4z" />
    </>
  ),
  approvals: (
    <>
      <path d="M12 2.8l7.2 2.7v6c0 4.6-3 7.6-7.2 9.2-4.2-1.6-7.2-4.6-7.2-9.2v-6z" />
      <path d="M8.6 11.8l2.3 2.3 4.6-4.8" />
    </>
  ),
  budgets: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.2" />
      <path d="M2.5 9.5h19M6.5 14.5h4" />
    </>
  ),
  audit: (
    <>
      <path d="M6 3.5h9l4 4V20a.8.8 0 01-.8.8H6a.8.8 0 01-.8-.8V4.3A.8.8 0 016 3.5z" />
      <path d="M14.6 3.8v3.8h3.8M8.5 12h7M8.5 15.5h5" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2.2" />
      <circle cx="9" cy="17" r="2.2" />
    </>
  ),
  search: <><circle cx="10.8" cy="10.8" r="6.4" /><path d="M15.6 15.6L21 21" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronDown: <path d="M5 9l7 7 7-7" />,
  arrowLeft: <path d="M20 12H4M10 6l-6 6 6 6" />,
  arrowRight: <path d="M4 12h16M14 6l6 6-6 6" />,
  arrowUpRight: <path d="M7 17L17 7M7 7h10v10" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20.5 14.2A8.6 8.6 0 019.8 3.5 8.8 8.8 0 1020.5 14.2z" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.4 9.2a2.7 2.7 0 015.2.9c0 1.8-2.6 2.1-2.6 3.8" /><circle cx="12" cy="17.4" r="0.9" fill="currentColor" stroke="none" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  play: <path d="M8 5.2v13.6l11-6.8z" />,
  pause: <><rect x="7" y="5" width="3.2" height="14" rx="0.6" /><rect x="13.8" y="5" width="3.2" height="14" rx="0.6" /></>,
  edit: <><path d="M4 20h4L20 8l-4-4L4 16v4z" /><path d="M14.5 5.5l4 4" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="1.6" /><path d="M15 9V6.6A1.6 1.6 0 0013.4 5H6.6A1.6 1.6 0 005 6.6v6.8A1.6 1.6 0 006.6 15H9" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l.8 13h10.4L18 7M9 7V4.5h6V7" /></>,
  archive: <><rect x="3" y="4" width="18" height="4.5" rx="1" /><path d="M4.5 8.5V19a1 1 0 001 1h13a1 1 0 001-1V8.5M10 12h4" /></>,
  check: <path d="M4.5 12.5l4.5 4.5L19.5 6.5" />,
  alert: <><path d="M12 3.2L21.5 20h-19z" /><path d="M12 9v5" /><circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5" /><circle cx="12" cy="7.8" r="0.9" fill="currentColor" stroke="none" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5.2l3.4 2" /></>,
  cpu: <><rect x="6" y="6" width="12" height="12" rx="2" /><rect x="9.4" y="9.4" width="5.2" height="5.2" rx="1" /><path d="M9.5 2.5v3M14.5 2.5v3M9.5 18.5v3M14.5 18.5v3M2.5 9.5h3M2.5 14.5h3M18.5 9.5h3M18.5 14.5h3" /></>,
  tool: <path d="M14.7 6.3a4.5 4.5 0 00-6 5.9L3.5 17.4a2 2 0 102.8 2.8l5.2-5.2a4.5 4.5 0 005.9-6l-3 3-2.4-2.4z" />,
  sparkles: <><path d="M11 3l1.6 4.4L17 9l-4.4 1.6L11 15l-1.6-4.4L5 9l4.4-1.6z" /><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></>,
  zap: <path d="M13 2.5L4.5 14H11l-1 7.5L19.5 10H13z" />,
  download: <><path d="M12 3v11M7.5 10L12 14.5 16.5 10" /><path d="M4 17v3.5h16V17" /></>,
  upload: <><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5" /><path d="M4 17v3.5h16V17" /></>,
  lock: <><rect x="4.5" y="10" width="15" height="10.5" rx="2" /><path d="M8 10V7.5a4 4 0 018 0V10" /><circle cx="12" cy="15.2" r="1.3" fill="currentColor" stroke="none" /></>,
  external: <><path d="M13 4h7v7M20 4l-9 9" /><path d="M18 13v6H5V6h6" /></>,
  refresh: <><path d="M20 11a8 8 0 10-2.3 6.1" /><path d="M20 4.5V11h-6.5" /></>,
  terminal: <><rect x="2.5" y="4" width="19" height="16" rx="2" /><path d="M6.5 9l3 3-3 3M12.5 15h5" /></>,
  key: <><circle cx="8" cy="8" r="4" /><path d="M11 11l9 9M16 16l2-2M18.5 18.5l2-2" /></>,
  mail: <><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M3 6.5l9 6.5 9-6.5" /></>,
  logout: <><path d="M9 4H4.5v16H9" /><path d="M14 8l4 4-4 4M18 12H8" /></>,
  dots: <><circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none" /></>,
  filter: <path d="M3 5h18l-7 8v6l-4 1.5V13z" />,
  layers: <><path d="M12 3l9 4.8-9 4.8-9-4.8z" /><path d="M3 12.4l9 4.8 9-4.8M3 16.8l9 4.8 9-4.8" /></>,
  activity: <path d="M3 12h4l2.5-7 4 14 2.5-7h5" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" />,
  branch: <><circle cx="6" cy="5" r="2" /><circle cx="6" cy="19" r="2" /><circle cx="18" cy="7" r="2" /><path d="M6 7v10M18 9c0 4-4 4-6 5" /></>,
  book: <><path d="M4 4.5A1.5 1.5 0 015.5 3H11v17H5.5A1.5 1.5 0 014 18.5z" /><path d="M20 4.5A1.5 1.5 0 0018.5 3H13v17h5.5a1.5 1.5 0 001.5-1.5z" /></>,
  gauge: <><path d="M4 18a9 9 0 1116 0" /><path d="M12 18l4-5" /><circle cx="12" cy="18" r="1.4" fill="currentColor" stroke="none" /></>,
  dollar: <><path d="M12 2.5v19" /><path d="M17 6.5H9.6a3.6 3.6 0 000 7.2h4.8a3.6 3.6 0 010 7.2H6.8" /></>,
  shield: <><path d="M12 2.8l7.2 2.7v6c0 4.6-3 7.6-7.2 9.2-4.2-1.6-7.2-4.6-7.2-9.2v-6z" /><path d="M9 12l2 2 4-4.5" /></>,
  link: <><path d="M10 13.5a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1.5 1.5" /><path d="M14 10.5a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1.5-1.5" /></>,
  command: <path d="M9 6a3 3 0 10-3 3h12a3 3 0 10-3-3v12a3 3 0 103-3H6a3 3 0 103 3z" />,
  panel: <><rect x="3" y="3.5" width="18" height="17" rx="2" /><path d="M9 3.5v17" /></>,
  map: <><path d="M3 6l6-2.5 6 2.5 6-2.5v14.5L15 20.5 9 18 3 20.5z" /><path d="M9 3.5V18M15 6v14.5" /></>,
  flame: <path d="M12 21.5c3.9 0 6.5-2.6 6.5-6.2 0-4.4-4-6-4.5-10.3-2.3 1-3.4 3-3.4 5.2 0 1.1-.6 1.8-1.3 1.8-.9 0-1.4-.9-1.5-2.1C6.5 11.4 5.5 13.4 5.5 15c0 3.8 2.6 6.5 6.5 6.5z" />,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3.5 19c.5-3 2.6-4.6 5.5-4.6s5 1.6 5.5 4.6" /><circle cx="17" cy="9.5" r="2.2" /><path d="M16.5 14.6c2.2.3 3.6 1.7 4 4" /></>,
  bell: <><path d="M6 9a6 6 0 1112 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9z" /><path d="M10 18.5a2 2 0 004 0" /></>,
  bolt: <path d="M13 2.5L4.5 14H11l-1 7.5L19.5 10H13z" />,
  router: <><rect x="2.5" y="13" width="19" height="8" rx="2" /><circle cx="6.5" cy="17" r="1" fill="currentColor" stroke="none" /><path d="M12 13V8M8.5 5.5a5 5 0 017 0M6 3a8.5 8.5 0 0112 0" /></>
};

export default function Icon({ name, size = 16, strokeWidth = 1.6, className, style }) {
  const path = PATHS[name];
  if (!path) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {path}
    </svg>
  );
}

export function BrandMark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className="brand-mark" aria-hidden="true">
      <path d="M16 2.8L28 9.5v13L16 29.2 4 22.5v-13z" stroke="currentColor" strokeWidth="1.3" opacity=".55" />
      <path d="M16 8.2l7 4v7.6l-7 4-7-4v-7.6z" stroke="currentColor" strokeWidth="1.1" opacity=".85" />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" />
      <path d="M16 3.4v5M28 9.8l-4.4 2.4M4 9.8l4.4 2.4M28 22.2l-4.4-2.4M4 22.2l4.4-2.4" stroke="currentColor" strokeWidth="1.1" opacity=".5" />
    </svg>
  );
}

export function GoogleMark({ size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.4-11.3-8.1l-6.5 5C9.6 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.3 4.1-4.1 5.5l6.2 5.2C41.4 34.9 44 30 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}
