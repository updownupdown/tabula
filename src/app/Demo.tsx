import { useMemo, type ReactNode } from 'react';
import { Stepper } from './HowTo';
import { Grass, Tent, Tree } from './icons';
import type { GameDef } from '../games/kit';
import { cloneSt, type PuzzleDef, type St } from '../puzzles/kit';
import { usePack } from '../puzzles/PuzzlePlayer';

type Theme = { accent: string; tint: string; ink: string; pen?: string };
const themeVars = (t: Theme) => ({ ['--accent' as string]: t.accent, ['--accent-tint' as string]: t.tint, ['--accent-ink' as string]: t.ink, ['--pen' as string]: t.pen ?? t.accent });

/**
 * The first puzzle of the pack, solved one reasoning step at a time on the
 * real board, so the rules can be seen working rather than only read.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PuzzleDemo({ def }: { def: PuzzleDef<any, any> }) {
  const ready = usePack(def);
  return ready ? <Demo def={def} /> : <div className="ht-card ht-stepper" style={{ minHeight: 380 }} />;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Demo({ def }: { def: PuzzleDef<any, any> }) {
  const { p, frames } = useMemo(() => {
    const e = def.pack.puzzles[0];
    const p = def.load(e);
    const sol = Uint8Array.from(e.sol);
    let st: St = def.empty(p);
    const frames: { st: St; hl: number[]; t?: string }[] = [{ st, hl: [] }];
    for (let guard = 0; guard < 120 && !def.solved(p, st, sol); guard++) {
      const d = def.deductions(p, st)[0];
      if (!d) break;
      let next = cloneSt(st);
      if (def.applyHint) next = def.applyHint(p, st, d);
      else for (const s of d.set) next.v[s.i] = s.v;
      st = next;
      frames.push({ st, hl: d.set.map((s) => s.i), t: d.technique });
    }
    if (def.solved(p, st, sol) && def.finish) frames.push({ st: def.finish(p, st, sol), hl: [] });
    return { p, frames };
  }, [def]);
  const noop = () => {};
  const Board = def.Board;
  const last = frames.length - 1;
  const caption = (k: number): ReactNode => {
    if (k === 0) return 'A small one, ready to solve. Step through it to see the reasoning, one move at a time.';
    const t = def.techniques.find((x) => x.id === frames[k].t);
    const solved = k === last ? ' Solved.' : '';
    if (!t) return k === last ? 'Solved.' : 'One more step of logic.';
    return <><b>{t.name}.</b> {t.summary}{solved}</>;
  };
  return (
    <div style={themeVars(def.theme)}>
      <Stepper n={frames.length} caption={caption}>
        {(k) => <Board p={p} st={frames[k].st} commit={noop} preview={noop} marks={{ hl: new Set(frames[k].hl), focus: new Set(), wrong: new Set() }} width={280} readOnly opts={{}} />}
      </Stepper>
    </div>
  );
}

/** The opening of a game, played out on the real board. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function GameDemo({ def }: { def: GameDef<any, any> }) {
  const frames = useMemo(() => {
    let s = def.initial();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out: { s: any; last: any; by: number }[] = [{ s, last: null, by: -1 }];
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
      const by = def.turn(s);
      s = def.play(s, m);
      out.push({ s, last: m, by });
    }
    return out;
  }, [def]);
  const Board = def.Board;
  return (
    <div style={themeVars(def.theme)}>
      <Stepper n={frames.length} label="Move" caption={(k) => (k === 0 ? 'The board at the start. Step through the opening moves of a game.' : <><b>{def.sides[frames[k].by]}</b> moves.{k === frames.length - 1 ? ' And so the game goes on.' : ''}</>)}>
        {(k) => (
          <div style={{ pointerEvents: 'none' }}>
            <Board s={frames[k].s} moves={[]} onMove={() => {}} last={frames[k].last} prev={k ? frames[k - 1].s : null} prevMove={frames[k].last} you={0} width={280} />
          </div>
        )}
      </Stepper>
    </div>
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
  const said = [
    'Trees are given; the numbers count tents in each row and column. Step through to solve it.',
    'The second row’s clue is 0, so it holds no tent: all grass.',
    'The second column is 0 as well: grass. So is the top corner, since the lower-left tree can only take the cell below it, and that column has just one tent.',
    'The top tree has one free side left. Its tent goes there.',
    'Tents never touch, so the cells around the new tent are grass.',
    'The lower-left tree takes the cell below it.',
    'The bottom row already has its tent, so the last tree’s tent goes above it, and the rest of that row is grass.',
    'The last empty cell is grass. Solved: one tent per tree, none touching.',
  ];
  const rows = [1, 0, 1, 1], cols = [1, 0, 1, 1];
  const c = 54;
  return (
    <div style={themeVars({ accent: 'var(--tents)', tint: 'var(--tents-tint)', ink: 'var(--tents-ink)' })}>
      <Stepper n={frames.length} caption={(k) => said[k]}>
        {(k) => {
          const f = frames[k];
          return (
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
          );
        }}
      </Stepper>
    </div>
  );
}
