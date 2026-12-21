import type { GameBoardProps, GameDef, Side } from '../kit';
import { evaluate, initial, moves, outcome, own, OwareState, play, sow } from './rules';
import { Ghost, Prompt } from '../marks';
import { useBig } from '../../app/layout';
import { HowTo } from '../../app/HowTo';

/** Scatter n seeds inside a pit in a stable, natural-looking way. */
function seedSpots(n: number, k: number): [number, number][] {
  const out: [number, number][] = [];
  const shown = Math.min(n, 18);
  for (let j = 0; j < shown; j++) {
    const a = j * 2.399963 + k * 0.7; // golden angle
    const r = 0.17 * Math.sqrt(j + 0.6);
    out.push([Math.cos(a) * Math.min(r, 0.62), Math.sin(a) * Math.min(r, 0.62)]);
  }
  return out;
}

const Seeds = ({ n, i, cx, cy, d }: { n: number; i: number; cx: number; cy: number; d: number }) => (
  <>
    {seedSpots(n, i).map(([x, y], j) => (
      <ellipse key={j} cx={cx + x * d / 2 * 1.25} cy={cy + y * d / 2 * 1.25} rx={d * 0.075} ry={d * 0.062} fill={j % 3 === 0 ? 'var(--oware-seed-2)' : 'var(--oware-seed)'} stroke="rgba(0,0,0,.18)" strokeWidth={0.6} />
    ))}
  </>
);

function Board({ s, moves: legal, onMove, prev, prevMove, you, width }: GameBoardProps<OwareState, number>) {
  const W = Math.min(width, 440 * useBig());
  const pad = 14, gap = 6;
  const d = (W - pad * 2 - gap * 5) / 6;
  const H = pad * 2 + d * 2 + 34;
  const bottom = you === 0 ? [0, 1, 2, 3, 4, 5] : [6, 7, 8, 9, 10, 11];
  const top = you === 0 ? [11, 10, 9, 8, 7, 6] : [5, 4, 3, 2, 1, 0];
  // The last sowing, replayed: where it ended and which pits it emptied.
  const r = prev && prevMove !== null ? sow(prev, prevMove) : null;
  const mover = prev ? prev.turn : 0;
  const taken = new Map<number, number>(r ? r.taken.map((k) => [k, r.pits[k]]) : []);
  const pit = (i: number, col: number, row: number) => {
    const cx = pad + col * (d + gap) + d / 2;
    const cy = pad + (row === 0 ? d / 2 : d * 1.5 + 34);
    const n = s.pits[i];
    const can = legal.includes(i);
    const isLast = prevMove === i;
    return (
      <g key={i} onClick={can ? () => onMove(i) : undefined} style={{ cursor: can ? 'pointer' : 'default' }} role={can ? 'button' : undefined} aria-label={`Pit with ${n} seeds${can ? ', tap to sow' : ''}`}>
        <circle cx={cx} cy={cy} r={d / 2} fill="var(--oware-pit)" />
        <circle cx={cx} cy={cy + 2} r={d / 2 - 3} fill="var(--oware-pit-deep)" />
        {can && <circle cx={cx} cy={cy} r={d / 2 - 1.5} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
        {r?.last === i && <circle cx={cx} cy={cy + 1} r={d / 2 - 6} fill="var(--oware-last)" fillOpacity={0.22} stroke="var(--oware-last)" strokeWidth={1.5} strokeOpacity={0.8} />}
        {isLast && <circle cx={cx} cy={cy} r={d / 2 - 1.5} fill="none" stroke="var(--oware-last)" strokeWidth={2} strokeDasharray="4 4" />}
        <Seeds n={n} i={i} cx={cx} cy={cy} d={d} />
        {!n && taken.get(i) ? <Ghost x={cx} y={cy} r={d / 2}><Seeds n={taken.get(i)!} i={i} cx={cx} cy={cy} d={d} /></Ghost> : null}
        <text x={cx} y={row === 0 ? cy + d / 2 + 13 : cy - d / 2 - 9} textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={600} fill="var(--oware-count)" className="num">{n}</text>
      </g>
    );
  };
  const counts = r ? r.taken.map((k) => r.pits[k]) : [];
  const total = counts.reduce((a, x) => a + x, 0);
  const starved = legal.length > 0 && s.pits.every((x, k) => own(s.turn, k) || x === 0);
  let say = '';
  if (starved) say = 'They have no seeds: you must sow some onto their side.';
  else if (total) say = `${mover === you ? 'You' : 'They'} took ${counts.length > 1 ? `${counts.join(' + ')} = ${total}` : total}.`;
  else if (legal.length) say = 'Tap one of your ringed pits to sow it.';
  return (
    <>
    <div style={{ width: W, borderRadius: 26, background: 'var(--oware-wood)', boxShadow: 'var(--lift), inset 0 0 0 1px rgba(0,0,0,.08)' }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Oware board">
        {top.map((i, c) => pit(i, c, 0))}
        {bottom.map((i, c) => pit(i, c, 1))}
      </svg>
    </div>
    <Prompt>{say}</Prompt>
    </>
  );
}

const Swatch = ({ side, size = 20 }: { side: Side; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill="var(--oware-wood)" />
    <ellipse cx={side ? 8 : 12} cy="9" rx="3.2" ry="2.7" fill="var(--oware-seed)" />
    <ellipse cx={side ? 12 : 8} cy="12" rx="3.2" ry="2.7" fill="var(--oware-seed-2)" />
  </svg>
);

function Rules() {
  return (
    <HowTo
      puzzle={false}
      goal="Capture 25 of the 48 seeds."
      rules={[
        { text: "Each side owns the six pits nearest them. Pick one of yours and sow its seeds one by one into the following pits, anticlockwise." },
        { text: "If your last seed lands on the other side and makes 2 or 3, you capture them, plus the pits just before it on that side that hold 2 or 3, in an unbroken run." },
        { text: "Capture 25 of the 48 seeds to win. 24 each is a draw." },
      ]}
      controls={[["tap", "Tap one of your ringed pits to sow it"]]}
      notes={["A pit with 12 or more seeds skips itself as it goes round. If your opponent has no seeds, you must give them some if you can; if you can’t, the game ends and you keep what is on your side. A capture that would take every one of their seeds takes nothing.", "If 50 moves each go by with no capture, the game ends and each side keeps the seeds on its own side."]}
    />
  );
}

function About() {
  return (
    <>
      <p>Oware is the Ashanti member of the mancala family, counting-and-sowing games played across Africa for many centuries. Boards are carved from wood; the seeds are often from the nicker tree.</p>
      <p>It spread with the Akan peoples of present-day Ghana and was carried to the Caribbean, where it is still played as warri. These rules, called abapa, are the ones used in tournaments.</p>
      <p>Good play is about counting: how many seeds will reach where, and which of your pits are about to become targets.</p>
    </>
  );
}

function Art() {
  const pits = [0, 1, 2, 3, 4, 5];
  const counts = [[4, 3, 0, 5, 2, 4], [1, 6, 4, 2, 7, 3]];
  return (
    <svg viewBox="0 0 366 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width="366" height="300" fill="var(--oware-sky)" />
      <circle cx="300" cy="96" r="26" fill="var(--oware-sun)" />
      <g transform="rotate(-4 183 110)">
        <rect x="40" y="58" width="286" height="112" rx="44" fill="var(--oware-wood)" />
        {counts.map((row, r) => pits.map((c) => {
          const cx = 74 + c * 44, cy = 88 + r * 52;
          return (
            <g key={`${r}${c}`}>
              <circle cx={cx} cy={cy} r="18" fill="var(--oware-pit-deep)" />
              {seedSpots(row[c], c + r * 6).map(([x, y], j) => <ellipse key={j} cx={cx + x * 22} cy={cy + y * 22} rx="3.2" ry="2.7" fill={j % 3 ? 'var(--oware-seed)' : 'var(--oware-seed-2)'} />)}
            </g>
          );
        }))}
      </g>
    </svg>
  );
}

export const oware: GameDef<OwareState, number> = {
  id: 'oware',
  name: 'Oware',
  initial,
  turn: (s) => s.turn,
  moves,
  play,
  outcome,
  evaluate,
  same: (a, b) => a === b,
  Board,
  Rules,
  About,
  Art,
  Swatch,
  sides: ['South', 'North'],
  status: (s, you) => ({ you: `${s.store[you]} captured`, them: `${s.store[1 - you]} captured` }),
  theme: { accent: 'var(--oware)', tint: 'var(--oware-tint)', ink: 'var(--oware-ink)', sky: 'var(--oware-sky)', fade: 'var(--oware-fade)' },
  kicker: 'Ghana · 17th century',
  intro: 'Sow seeds around the board and capture where your last seed makes two or three. First to 25 wins.',
  firstSide: 0,
};
