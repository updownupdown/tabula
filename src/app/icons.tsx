const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Back = () => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} strokeWidth={2} aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>);
export const More = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>);
export const Gear = () => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></svg>);
export const Undo = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></svg>);
export const Redo = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M15 14l5-5-5-5" /><path d="M20 9H10a6 6 0 000 12h3" /></svg>);
export const Bulb = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0012 3z" /></svg>);
export const Check = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.5 2.5L16 9.5" /></svg>);
export const Arrow = () => (<svg width="18" height="18" viewBox="0 0 24 24" {...s} strokeWidth={2.2} aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const Help = () => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 014.8.9c0 1.7-2.4 2.1-2.4 3.6" /><circle cx="12" cy="17" r=".6" fill="currentColor" /></svg>);

export const Tree = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size * 30 / 28} viewBox="0 0 28 30" aria-hidden="true">
    <rect x="12.6" y="18" width="2.8" height="10" rx="1.2" fill="var(--trunk)" />
    <circle cx="14" cy="12" r="10" fill="var(--tree)" />
    <circle cx="10.5" cy="9" r="3.2" fill="var(--tree-hi)" />
  </svg>
);
export const Tent = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size * 26 / 28} viewBox="0 0 28 26" aria-hidden="true">
    <path d="M2 24 L14 3 L26 24 Z" fill="var(--tent)" />
    <path d="M14 3 L14 24" stroke="var(--tent-dark)" strokeWidth="1.4" />
    <path d="M10.5 24 L14 15.5 L17.5 24 Z" fill="var(--tent-door)" />
  </svg>
);
export const Grass = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size * 10 / 14} viewBox="0 0 14 10" aria-hidden="true">
    <path d="M2 9 L4 3 M7 9 L7 1 M12 9 L10 3" stroke="var(--tents-blade)" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const Sliders = () => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2.2" /><circle cx="9" cy="16" r="2.2" /></svg>);
export const Close = () => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} strokeWidth={2} aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const Star = ({ filled = false, size = 20 }: { filled?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...s} fill={filled ? 'currentColor' : 'none'} aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" /></svg>
);
export const HomeIcon = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M4 11l8-6.5L20 11v8.5a1 1 0 01-1 1h-4.5v-6h-5v6H5a1 1 0 01-1-1z" /></svg>);
export const GridIcon = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>);
export const StonesIcon = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><circle cx="8" cy="9" r="4" /><circle cx="16" cy="15" r="4" fill="currentColor" /></svg>);
