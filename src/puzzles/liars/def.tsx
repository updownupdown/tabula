import { useRef } from 'react';
import { boardPoint, HintRing, Num } from '../frame';
import { useMarkGesture } from '../marks';
import { BoardProps, PuzzleDef } from '../kit';
import { lazyPack } from '../lazyPack';
import { HowTo, Scene } from '../../app/HowTo';
import { deductions, HONEST, LIAR, Liars, LiarsData, load, TECHNIQUES } from './engine';
import { useBig } from '../../app/layout';

const pack = lazyPack<LiarsData>('liars', () => import('../../packs/liars.json'));

/** Someone in the crowd, with what they say. look picks their hair and jumper; v is what the player thinks of them. */
function Person({ s, look, says, v, sure, wrong }: { s: number; look: number; says: number; v: number; sure?: boolean; wrong?: boolean }) {
  const k = s / 60, hair = look % 4, coat = `var(--la-coat-${(look % 5) + 1})`, tone = `var(--la-hair-${((look >> 2) % 3) + 1})`;
  const bed = wrong ? 'var(--la-wrong)' : v === LIAR ? 'var(--la-liar)' : v === HONEST ? 'var(--la-honest)' : 'var(--la-card)';
  const edge = v === LIAR ? 'var(--la-liar-edge)' : v === HONEST ? 'var(--la-honest-edge)' : 'var(--la-card-edge)';
  return (
    <g pointerEvents="none" transform={`scale(${k})`}>
      <rect x={2} y={2} width={56} height={56} rx={11} fill={bed} stroke={edge} strokeWidth={v ? 2.2 : 1.2} style={{ transition: 'fill 200ms ease, stroke 200ms ease' }} />
      <path d="M7 58C7 47 14 44 22 44S37 47 37 58Z" fill={coat} />
      <circle cx={22} cy={32} r={12.5} fill="var(--la-face)" />
      {hair === 0 && <path d="M9.5 31C8 19 15 17 22 17S36 19 34.5 31C32 25 27 24 22 24S12 25 9.5 31Z" fill={tone} />}
      {hair === 1 && <><path d="M9 32C7 17 17 17 22 17S37 17 35 32C33 27 30 23 19 24C13 25 11 28 9 32Z" fill={tone} /><path d="M9.5 30v11M34.5 30v11" stroke={tone} strokeWidth={5} strokeLinecap="round" /></>}
      {hair === 2 && <><path d="M8.5 27H35.500C35 18 29 16.5 22 16.500S9 18 8.5 27Z" fill={coat} /><path d="M7 27.500H37" stroke={tone} strokeWidth={3.4} strokeLinecap="round" /></>}
      {hair === 3 && <><circle cx={22} cy={15.5} r={5} fill={tone} /><path d="M9.5 30C9 20 15 18.5 22 18.500S35 20 34.5 30C31 24 26 23 22 23S13 24 9.5 30Z" fill={tone} /></>}
      <circle cx={17.5} cy={32} r={1.7} fill="var(--la-ink)" /><circle cx={26.5} cy={32} r={1.7} fill="var(--la-ink)" />
      {/* A liar's nose grows, and an honest face smiles. */}
      {v === LIAR
        ? <g className="la-nose"><path d="M22 34.500H37.5" stroke="var(--la-nose)" strokeWidth={3.8} strokeLinecap="round" /><path d="M18 40.500h7" stroke="var(--la-ink)" strokeWidth={1.8} strokeLinecap="round" /></g>
        : v === HONEST ? <path className="note-in" d="M16.5 37.500q5.5 5.5 11 0" stroke="var(--la-ink)" strokeWidth={2} strokeLinecap="round" fill="none" />
          : <path d="M18.5 39.500h7" stroke="var(--la-ink)" strokeWidth={1.8} strokeLinecap="round" />}
      <path d="M37 24.500L34.5 29L42 25Z" fill="var(--la-bubble)" />
      <circle cx={43} cy={16.5} r={11.5} fill="var(--la-bubble)" />
      <Num x={43} y={16.5} size={17} fill="var(--la-say)" weight={700}>{says}</Num>
      {sure && <g><circle cx={48.5} cy={48.5} r={6} fill={edge} /><path d={v === LIAR ? 'M46.3 46.300l4.4 4.400M50.7 46.300l-4.4 4.4' : 'M45.8 48.700l2 2 3.6-4'} stroke="var(--la-bubble)" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>}
    </g>
  );
}
const lookOf = (i: number) => (Math.imul(i + 3, 2654435761) >>> 9) % 60;

function Board({ p, st, commit, preview, marks, width, readOnly }: BoardProps<Liars>) {
  const R = p.rows, C = p.cols, pad = 6;
  const cell = Math.min(66 * useBig(), (width - 2 * pad) / C), W = C * cell + 2 * pad, H = R * cell + 2 * pad;
  const svg = useRef<SVGSVGElement>(null);
  const cellAt = (e: React.PointerEvent) => {
    const q = boardPoint(svg, e, W, H), c = Math.floor((q.x - pad) / cell), r = Math.floor((q.y - pad) / cell);
    return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c;
  };
  const press = useMarkGesture({ st, commit, preview, readOnly, cellAt, editable: (i) => !p.givens[i], thing: LIAR, out: HONEST });
  return (
    <div className="pz-board" style={{ width: W, padding: 0 }}>
      <svg ref={svg} className="pz-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} data-grid={`${pad},${pad},${cell},${C},${R}`} {...press}
        role="group" aria-label={`A crowd of ${R} by ${C}`} style={{ touchAction: 'none', borderRadius: 14 }}>
        <rect width={W} height={H} rx={14} fill="var(--la-square)" />
        {p.says.map((n, i) => {
          const x = pad + (i % C) * cell, y = pad + Math.floor(i / C) * cell;
          return (
            <g key={i}>
              <g transform={`translate(${x} ${y})`}><Person s={cell} look={lookOf(i)} says={n} v={st.v[i]} sure={!!p.givens[i]} wrong={marks.wrong.has(i)} /></g>
              <HintRing marks={marks} i={i} x={x} y={y} s={cell} inset={2} r={cell * 0.18} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Rules() {
  // Each cell is a digit for what they say; m marks who is a liar (l), honest (h) or open.
  const S = ({ g, who, cell = 50 }: { g: string; who: string[]; cell?: number }) => (
    <Scene bare bed="var(--la-square)" gap={0} cell={cell} frames={who}
      draw={(ch, s, i) => <Person s={s} look={lookOf(i)} says={+g.replaceAll('/', '')[i]} v={ch === 'l' ? LIAR : ch === 'h' ? HONEST : 0} />} />
  );
  return (
    <HowTo
      goal="Work out who in the crowd is lying."
      rules={[
        { show: <S g="112/100" who={['uuu/uuu', 'uul/uuu', 'uul/uhu']} />, text: 'Everyone says how many liars stand right next to them, corners included.' },
        { show: <S g="100/110" who={['hhu/lhh', 'hhh/lhh']} />, text: 'An honest person’s number is right. Each person beside the one liar here says 1.' },
        { show: <S g="03/00" who={['hu/hh', 'hl/hh']} />, text: 'A liar’s number is always wrong. Nobody near this one is lying, yet they say 3.' },
      ]}
      controls={[['tap', 'Liar, then honest, then clear'], ['hold', 'Honest straight away'], ['drag', 'Mark everyone along the way honest']]}
      notes={['People with a small badge have already been found out.']}
    />
  );
}

function About() {
  return (
    <>
      <p>Riddles about truth-tellers and liars were made famous by the logician Raymond Smullyan in 1978, with his island of knights and knaves. Here a whole crowd is mixed together.</p>
      <p>Look for claims that can’t be true: someone in a corner has only three neighbours. Then ask what an honest answer would force on everybody around.</p>
    </>
  );
}

export const liars: PuzzleDef<LiarsData, Liars> = {
  id: 'liars',
  name: 'Liars',
  pack,
  load: (e) => load(e.d),
  sizeLabel: (p) => `${p.rows}×${p.cols}`,
  empty: (p) => ({ v: p.givens.slice() as Uint8Array<ArrayBuffer> }),
  wrong: (_p, st, sol) => { const w: number[] = []; st.v.forEach((x, i) => { if (x && x !== sol[i]) w.push(i); }); return w; },
  // Finding every liar is enough; the honest don't all need marking.
  solved: (_p, st, sol) => sol.every((x, i) => (st.v[i] === LIAR) === (x === LIAR)),
  finish: (_p, _st, sol) => ({ v: Uint8Array.from(sol) }),
  deductions: (p, st) => deductions(p, st.v),
  techniques: TECHNIQUES,
  Board,
  Rules,
  About,
  Art: () => null,
  theme: { accent: 'var(--liars)', tint: 'var(--liars-tint)', ink: 'var(--liars-ink)', sky: 'var(--liars-sky)', fade: 'var(--liars-fade)' },
  kicker: 'Truth and lies',
  intro: 'Everybody counts the liars around them. The honest ones get it right, the liars never do. Find out who is who.',
};
