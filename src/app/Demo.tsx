import { useEffect, useMemo, useState } from 'react';
import { Grass, Tent, Tree } from './icons';
import type { GameDef } from '../games/kit';
import { cloneSt, type PuzzleDef, type St } from '../puzzles/kit';
import { usePack } from '../puzzles/PuzzlePlayer';

/** Advances 0..n-1 on a timer, lingering on the last frame, then starts over. */
function useFrames(n: number, step: number, hold: number) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (n <= 1) return;
    const t = setTimeout(() => setK((x) => (x + 1) % n), k === n - 1 ? hold : k === 0 ? step * 1.6 : step);
    return () => clearTimeout(t);
  }, [k, n, step, hold]);
  return k;
}

const Frame = ({ children, caption, theme }: { children: React.ReactNode; caption: string; theme: { accent: string; tint: string; ink: string; pen?: string } }) => (
  <figure className="demo" style={{ ['--accent' as string]: theme.accent, ['--accent-tint' as string]: theme.tint, ['--accent-ink' as string]: theme.ink, ['--pen' as string]: theme.pen ?? theme.accent }}>
    <div className="demo-stage">{children}</div>
    <figcaption>{caption}</figcaption>
  </figure>
);

/**
 * The first puzzle of the pack, solved one reasoning step at a time on the
 * real board, so the rules can be seen working rather than only read.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PuzzleDemo({ def }: { def: PuzzleDef<any, any> }) {
  const ready = usePack(def);
  return ready ? <Demo def={def} /> : <Frame theme={def.theme} caption="Watch a small one being solved, one step at a time."><div style={{ width: 280, height: 200 }} /></Frame>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Demo({ def }: { def: PuzzleDef<any, any> }) {
  const { p, frames } = useMemo(() => {
    const e = def.pack.puzzles[0];
    const p = def.load(e);
    const sol = Uint8Array.from(e.sol);
    let st: St = def.empty(p);
    const frames: { st: St; hl: number[] }[] = [{ st, hl: [] }];
    for (let guard = 0; guard < 120 && !def.solved(p, st, sol); guard++) {
      const d = def.deductions(p, st)[0];
      if (!d) break;
      let next = cloneSt(st);
      if (def.applyHint) next = def.applyHint(p, st, d);
      else for (const s of d.set) next.v[s.i] = s.v;
      st = next;
      frames.push({ st, hl: d.set.map((s) => s.i) });
    }
    if (def.solved(p, st, sol) && def.finish) frames.push({ st: def.finish(p, st, sol), hl: [] });
    return { p, frames };
  }, [def]);
  const k = useFrames(frames.length, frames.length > 30 ? 840 : 1300, 3400);
  const f = frames[k];
  const noop = () => {};
  const Board = def.Board;
  return (
    <Frame theme={def.theme} caption={k === frames.length - 1 ? 'Solved.' : 'Watch a small one being solved, one step at a time.'}>
      <Board p={p} st={f.st} commit={noop} preview={noop} marks={{ hl: new Set(f.hl), focus: new Set(), wrong: new Set() }} width={280} readOnly opts={{}} />
    </Frame>
  );
}

/** The opening of a game, played out on the real board. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function GameDemo({ def }: { def: GameDef<any, any> }) {
  const frames = useMemo(() => {
    let s = def.initial();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out: { s: any; last: any }[] = [{ s, last: null }];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let ply = 0; ply < 14 && !def.outcome(s); ply++) {
      const ms = def.moves(s);
      if (!ms.length) break;
      // Greedy, with a little variety: good enough to show how pieces move and capture.
      const sign = def.turn(s) === 0 ? 1 : -1;
      const scored = ms.map((m) => ({ m, v: sign * def.evaluate(def.play(s, m)) + rnd() * 25 }));
      scored.sort((a, b) => b.v - a.v);
      const m = scored[0].m;
      s = def.play(s, m);
      out.push({ s, last: m });
    }
    return out;
  }, [def]);
  const k = useFrames(frames.length, 1800, 3400);
  const f = frames[k];
  const Board = def.Board;
  return (
    <Frame theme={def.theme} caption="The opening few moves of a game.">
      <div style={{ pointerEvents: 'none' }}>
        <Board s={f.s} moves={[]} onMove={() => {}} last={f.last} you={0} width={280} />
      </div>
    </Frame>
  );
}

/** Tents has its own board, so its demo is a little hand-made solve. */
export function TentsDemo() {
  // 0 empty, 1 tree, 2 tent, 3 grass.
  const T = 1, X = 2, G = 3;
  const start = [0, T, 0, 0, 0, 0, 0, 0, T, 0, 0, 0, 0, 0, 0, T];
  const steps: [number, number][][] = [
    [[4, G], [5, G], [6, G], [7, G]],              // the 0 row
    [[13, G], [9, G], [0, G]],                        // the 0 column
    [[2, X]],                                         // the top tree's only spot left
    [[3, G], [6, G], [7, G]],                         // around that tent
    [[12, X]],                                        // the left tree's tent
    [[10, G], [11, X]],                               // last tent, then grass
    [[14, G]],
  ];
  const frames = useMemo(() => {
    const out: { b: number[]; hl: number[] }[] = [{ b: start, hl: [] }];
    let b = start;
    for (const s of steps) { b = b.slice(); for (const [i, v] of s) b[i] = v; out.push({ b, hl: s.map(([i]) => i) }); }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const k = useFrames(frames.length, 1800, 3400);
  const f = frames[k];
  const rows = [1, 0, 1, 1], cols = [1, 0, 1, 1];
  const c = 54;
  return (
    <Frame theme={{ accent: 'var(--tents)', tint: 'var(--tents-tint)', ink: 'var(--tents-ink)' }} caption={k === frames.length - 1 ? 'Solved: one tent per tree, none touching.' : 'Watch a small one being solved.'}>
      <div className="board" style={{ padding: '8px 10px 10px 4px', display: 'grid', gridTemplateColumns: `22px repeat(4, ${c}px)`, gridTemplateRows: `24px repeat(4, ${c}px)` }}>
        <div />
        {cols.map((n, j) => <div key={`c${j}`} className="clue" style={{ fontSize: 15 }}>{n}</div>)}
        {rows.map((n, r) => [
          <div key={`r${r}`} className="clue" style={{ fontSize: 15 }}>{n}</div>,
          ...[0, 1, 2, 3].map((cc) => {
            const i = r * 4 + cc, v = f.b[i];
            return (
              <div key={i} className="cell" style={{ background: f.hl.includes(i) ? 'color-mix(in srgb, var(--tents) 18%, var(--card))' : v === G ? 'var(--tents-grass)' : 'var(--card)', boxShadow: `inset ${cc ? 1 : 0}px ${r ? 1 : 0}px 0 var(--line)`, transition: 'background 300ms' }}>
                {v === T && <Tree size={c * 0.84} />}
                {v === X && <span className="pop" style={{ display: 'flex' }}><Tent size={c * 0.82} /></span>}
                {v === G && <Grass size={c * 0.7} />}
              </div>
            );
          }),
        ])}
      </div>
    </Frame>
  );
}
