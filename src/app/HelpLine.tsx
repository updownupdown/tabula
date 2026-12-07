import { useRef, useState } from 'react';
import { Bulb, Close } from './icons';

/**
 * The controls reminder under a board, as a soft card. It stays away once
 * the player already knows the controls, fades out the moment they show
 * that they do, and can be closed or swiped away.
 */
/** Height kept free for the card above a phone's toolbar (card plus its gap). */
export const HELP_ROOM = 66;

export function HelpLine({ text, known }: { text: string; known: boolean }) {
  // Known when the screen opened: never show it.
  const [knownAtStart] = useState(known);
  const [closed, setClosed] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x0: number; dx: number } | null>(null);
  if (knownAtStart) return null;
  const gone = known || closed;
  const move = (dx: number) => {
    if (!el.current) return;
    el.current.style.transform = dx ? `translateX(${dx}px)` : '';
    el.current.style.opacity = dx ? String(Math.max(0.2, 1 - Math.abs(dx) / 220)) : '';
  };
  return (
    <div ref={el} className={`help-card${gone ? ' gone' : ''}`} aria-hidden={gone} role="note"
      onPointerDown={(e) => { if ((e.target as Element).closest('button')) return; drag.current = { x0: e.clientX, dx: 0 }; el.current?.classList.add('drag'); el.current?.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; d.dx = e.clientX - d.x0; move(d.dx); }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        el.current?.classList.remove('drag');
        if (!d) return;
        if (Math.abs(d.dx) > 70) { move(d.dx > 0 ? 360 : -360); setClosed(true); } else move(0);
      }}
      onPointerCancel={() => { drag.current = null; el.current?.classList.remove('drag'); move(0); }}>
      <Bulb />
      <span>{text}</span>
      <button className="x" aria-label="Dismiss" onClick={() => setClosed(true)}><Close /></button>
    </div>
  );
}
