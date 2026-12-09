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

const tuft = (x: number, y: number, k: number) => (
  <path transform={`translate(${x} ${y}) scale(${k})`} d="M-12 0 q3 -16 9 -20 q-2 9 2 20 q3 -13 9 -17 q-3 9 -1 17 q3 -9 8 -11 q-3 6 -2 11 z" />
);

/** Tents pieces: a pine with a shadow side, a ridge tent seen at an angle, and three tufts of grass. */
export const Tree = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="50" cy="91" rx="20" ry="4.5" fill="var(--shade)" />
    <rect x="46" y="74" width="8" height="16" rx="2" fill="var(--trunk)" />
    <path d="M50 8 L74 42 L26 42 Z M50 26 L80 62 L20 62 Z M50 44 L86 80 L14 80 Z" fill="var(--tree)" />
    <path d="M50 8 L74 42 L50 42 Z M50 26 L80 62 L50 62 Z M50 44 L86 80 L50 80 Z" fill="var(--tree-dark)" />
  </svg>
);
export const Tent = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="48" cy="88" rx="40" ry="5" fill="var(--shade)" />
    <path d="M32 20 L70 26 L90 84 L54 84 Z" fill="var(--tent-dark)" />
    <path d="M10 84 L32 20 L54 84 Z" fill="var(--tent)" />
    <path d="M32 44 L24 84 L40 84 Z" fill="var(--tent-door)" />
    <path d="M32 20 L70 26 M10 84 L5 92 M90 84 L95 92" stroke="var(--tent-rope)" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);
export const Grass = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="var(--tents-blade)" aria-hidden="true">
    {tuft(24, 62, 1.6)}{tuft(80, 38, 1.1)}{tuft(72, 90, 0.8)}
  </svg>
);

export const Sliders = () => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2.2" /><circle cx="9" cy="16" r="2.2" /></svg>);
export const Close = ({ size = 20 }: { size?: number }) => (<svg width={size} height={size} viewBox="0 0 24 24" {...s} strokeWidth={2} aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const Star = ({ filled = false, size = 20 }: { filled?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...s} fill={filled ? 'currentColor' : 'none'} aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" /></svg>
);
export const HomeIcon = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M4 11l8-6.5L20 11v8.5a1 1 0 01-1 1h-4.5v-6h-5v6H5a1 1 0 01-1-1z" /></svg>);
export const GridIcon = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>);
export const StonesIcon = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><circle cx="8" cy="9" r="4" /><circle cx="16" cy="15" r="4" fill="currentColor" /></svg>);
export const Info = () => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="7.6" r=".7" fill="currentColor" /></svg>);
export const Book = () => (<svg width="22" height="22" viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z" /><path d="M12 6v13.5" /></svg>);
export const Play = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>);
export const Chevron = ({ open }: { open: boolean }) => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} strokeWidth={2} aria-hidden="true" style={{ transition: 'transform 200ms', transform: open ? 'rotate(180deg)' : 'none' }}><path d="M6 9l6 6 6-6" /></svg>);
export const Lock = ({ size = 18 }: { size?: number }) => (<svg width={size} height={size} viewBox="0 0 24 24" {...s} aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5" /></svg>);
export const Reset = () => (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4.5 4.5v3.6h3.6" /></svg>);
/** A bare "i", for About buttons. */
export const InfoI = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 10.5v7.5" /><circle cx="12" cy="6.4" r="1.1" fill="currentColor" stroke="none" /></svg>);
/** Resume: a play triangle in a ring, for things you can pick up where you left off. */
export const Resume = ({ size = 18 }: { size?: number }) => (<svg width={size} height={size} viewBox="0 0 24 24" {...s} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M10.2 8.6v6.8l5.4-3.4z" fill="currentColor" strokeWidth={1.4} /></svg>);
/** The app's mark: five rounded squares in a T, without a plate. */
export const Logo = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="12 12 76 76" aria-hidden="true">
    <rect x="13" y="13" width="23" height="23" rx="5" fill="#2FB09F" /><rect x="38.5" y="13" width="23" height="23" rx="5" fill="#D2563D" /><rect x="64" y="13" width="23" height="23" rx="5" fill="#9A4689" />
    <rect x="38.5" y="38.5" width="23" height="23" rx="5" fill="#337CA0" /><rect x="38.5" y="64" width="23" height="23" rx="5" fill="#EC9232" />
  </svg>
);
/** Instructions: a page of rules. */
export const Instructions = () => (<svg width="20" height="20" viewBox="0 0 24 24" {...s} aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="2.5" /><path d="M8.6 8.5h6.8M8.6 12h6.8M8.6 15.5h4" /></svg>);
