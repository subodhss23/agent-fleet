export const NAV = [
  { section: 'Flight' },
  { href: '/deck', label: 'Deck', icon: 'deck', title: 'Flight deck' },
  { href: '/agents', label: 'Hangar', icon: 'agents', title: 'Hangar' },
  { href: '/runs', label: 'Runs', icon: 'runs', title: 'Runs & black box' },
  { href: '/analytics', label: 'Telemetry', icon: 'analytics', title: 'Telemetry' },
  { section: 'Train' },
  { href: '/academy', label: 'Flight school', icon: 'academy', title: 'Flight school' },
  { href: '/playground', label: 'Wind tunnel', icon: 'playground', title: 'Wind tunnel' },
  { href: '/library', label: 'Library', icon: 'library', title: 'Library' },
  { section: 'Ops' },
  { href: '/approvals', label: 'Approvals', icon: 'approvals', badge: 'pending', title: 'Approvals' },
  { href: '/budgets', label: 'Budgets', icon: 'budgets', title: 'Budgets & chargeback' },
  { href: '/audit', label: 'Audit log', icon: 'audit', title: 'Audit log' },
  { href: '/settings', label: 'Settings', icon: 'settings', title: 'Settings' }
];

export const CRUMB_MAP = {
  deck: 'Deck',
  agents: 'Hangar',
  runs: 'Runs',
  analytics: 'Telemetry',
  academy: 'Flight school',
  playground: 'Wind tunnel',
  library: 'Library',
  approvals: 'Approvals',
  budgets: 'Budgets',
  audit: 'Audit log',
  settings: 'Settings',
  new: 'New agent'
};

export function crumbFor(pathname) {
  const parts = String(pathname || '/').split('/').filter(Boolean);
  if (!parts.length) return 'Deck';
  if (parts[0] === 'agents' && parts[1] && parts[1] !== 'new') return 'Studio';
  if (parts[0] === 'academy' && parts[1]) return 'Lesson';
  return CRUMB_MAP[parts[0]] || parts[0];
}
