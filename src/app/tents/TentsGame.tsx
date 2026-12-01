import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board, emptyBoard, EMPTY, GRASS, lines, matchesSolution, TENT, TREE } from '../../engine/tents/model';
import { AUTO, Mask } from '../../engine/tents/autograss';
import { attribute, Deduction, nextDeduction, TECHNIQUE_BY_ID } from '../../engine/tents/solver';
import { GRADE_NAMES } from '../../packs/types';
import { Arrow, Back, Bulb, Help, Check, Grass, Redo, Sliders, Tent, Tree, Undo } from '../icons';
import { getData, record, setRecord, update, useData } from '../store';
import { Modal, SettingsModal } from '../Settings';
import { sound, haptic } from '../sound';
import { MASTERY } from '../TentsList';
import { getPuzzle, PACK, solutionBoard, toPuzzle } from './pack';
import { TentsRules } from './Rules';

const encode = (b: Board) => Array.from(b).join('');
const decode = (s: string) => Uint8Array.from(s, (c) => Number(c));

type St = { b: Board; mask: Mask };

type Hint =
  | { kind: 'mistake'; cells: number[]; stage: number }
  | { kind: 'step'; d: Deduction; stage: number }
  | { kind: 'none'; stage: number };

function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function useHeight() {
  const [h, setH] = useState(() => window.innerHeight);
  useEffect(() => {
    const on = () => setH(window.innerHeight);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return h;
}

function useWidth() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

export function TentsGame({ n }: { n: number }) {
  const pp = getPuzzle(n);
  if (!pp) {
    return (
      <main className="screen">
        <a className="round-btn" href="#/tents" aria-label="Back"><Back /></a>
        <p>There is no Tents No. {n} yet.</p>
      </main>
    );
  }
  return <Game key={n} n={n} />;
}

function Game({ n }: { n: number }) {
  const pp = getPuzzle(n)!;
  const p = useMemo(() => toPuzzle(pp), [pp]);
  const ls = useMemo(() => lines(p), [p]);
  const sol = useMemo(() => solutionBoard(pp), [pp]);
  const { settings } = useData();
  const rec0 = useMemo(() => record(getData(), 'tents', n), [n]);

  const [state, setState] = useState<St>(() => {
    const b = rec0.board && !rec0.solved ? decode(rec0.board) : emptyBoard(p);
    const mask: Mask = new Uint8Array(b.length);
    if (rec0.board && !rec0.solved) for (const i of rec0.auto ?? []) if (b[i] === GRASS) mask[i] = AUTO;
    return { b, mask };
  });
  const board = state.b;
  const setBoard = (b: Board) => setState({ b, mask: new Uint8Array(b.length) });
  const [preview, setPreview] = useState<Board | null>(null);
  const [past, setPast] = useState<St[]>([]);
  const [future, setFuture] = useState<St[]>([]);
  const [elapsed, setElapsed] = useState(rec0.solved ? 0 : rec0.elapsed);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState<Hint | null>(null);
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [rules, setRules] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newTechs, setNewTechs] = useState<string[]>([]);
  const [lastSet, setLastSet] = useState<number | null>(null);
  const hintsRef = useRef(rec0.solved ? 0 : rec0.hints);
  const mistakesRef = useRef(rec0.solved ? 0 : rec0.mistakes);

  const shown = preview ?? board;

  useEffect(() => {
    update((d) => { d.lastPlayed = { type: 'tents', n }; });
  }, [n]);

  // Timer, paused when hidden or solved.
  useEffect(() => {
    if (solved) return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') setElapsed((e) => e + 1000);
    }, 1000);
    return () => clearInterval(id);
  }, [solved]);

  // Save progress.
  useEffect(() => {
    if (solved) return;
    const t = setTimeout(() => {
      setRecord('tents', n, (r) => {
        r.board = encode(board);
        r.auto = state.mask.reduce<number[]>((a, v, i) => (v === AUTO ? (a.push(i), a) : a), []);
        r.elapsed = elapsed;
        r.hints = hintsRef.current;
        r.mistakes = mistakesRef.current;
      });
    }, 300);
    return () => clearTimeout(t);
  }, [board, state.mask, elapsed, n, solved]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const wrongCells = useCallback((b: Board) => {
    const out: number[] = [];
    for (let i = 0; i < b.length; i++) {
      if (b[i] === TENT && sol[i] !== TENT) out.push(i);
      else if (b[i] === GRASS && sol[i] === TENT) out.push(i);
    }
    return out;
  }, [sol]);

  const finish = useCallback((final: Board) => {
    const done = final.slice();
    for (let i = 0; i < done.length; i++) if (done[i] === EMPTY) done[i] = GRASS;
    setBoard(done);
    setSolved(true);
    setHint(null);
    sound.solved();
    haptic(20);
    setRecord('tents', n, (r) => {
      r.solved = true;
      r.board = undefined;
      r.auto = undefined;
      r.elapsed = 0;
      r.bestMs = r.bestMs ? Math.min(r.bestMs, elapsed) : elapsed;
      r.clean = (r.clean ?? false) || (hintsRef.current === 0 && mistakesRef.current === 0);
      r.hints = hintsRef.current;
      r.mistakes = mistakesRef.current;
    });
  }, [n, elapsed]);

  const credit = useCallback((prev: Board, changes: { i: number; v: number }[]) => {
    if (wrongCells(prev).length) return;
    const fresh: string[] = [];
    update((d) => {
      d.techniques.tents ??= {};
      for (const { i, v } of changes.slice(0, 3)) {
        const correct = v === TENT ? sol[i] === TENT : v === GRASS ? sol[i] !== TENT : false;
        if (!correct) continue;
        const id = attribute(p, prev, i, v);
        if (!id) continue;
        const before = d.techniques.tents[id] ?? 0;
        d.techniques.tents[id] = before + 1;
        if (before + 1 === MASTERY) fresh.push(TECHNIQUE_BY_ID[id].name);
      }
    });
    if (fresh.length) setNewTechs((t) => [...t, ...fresh]);
  }, [p, sol, wrongCells]);

  const commit = useCallback((prev: Board, next: Board, opts: { credit: boolean }) => {
    const changes: { i: number; v: number }[] = [];
    for (let i = 0; i < next.length; i++) if (next[i] !== prev[i]) changes.push({ i, v: next[i] });
    if (!changes.length) return;
    setPast((h) => [...h.slice(-199), state]);
    setFuture([]);
    setState({ b: next, mask: new Uint8Array(next.length) });
    setWrong(new Set());
    if (opts.credit) credit(prev, changes);
    if (matchesSolution(next, sol)) finish(next);
  }, [state, credit, sol, finish]);

  // ---- Gestures: tap cycles, long press marks grass, drag paints or erases grass ----
  // A drag can start anywhere around the board (on the clues or the margin):
  // the first cell it reaches decides whether it paints or erases.
  type Drag = { start: number; mode: 'paint' | 'erase' | null; moved: boolean; base: Board; cur: Board; timer?: ReturnType<typeof setTimeout>; long: boolean };
  const drag = useRef<Drag | null>(null);
  const cellAt = (x: number, y: number) => {
    const el = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest('[data-i]') as HTMLElement | null;
    return el ? Number(el.dataset.i) : -1;
  };
  const modeFor = (v: number) => (v === EMPTY ? 'paint' : v === GRASS ? 'erase' : null);
  const onDown = (e: React.PointerEvent) => {
    if (solved || hint) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i >= 0 && board[i] === TREE) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const dr: Drag = { start: i, mode: i >= 0 ? modeFor(board[i]) : null, moved: false, base: board, cur: board.slice(), long: false };
    if (i >= 0) {
      dr.timer = setTimeout(() => {
        if (drag.current !== dr || dr.moved) return;
        // Long press: grass (or clear it if it's already grass).
        dr.long = true;
        const next = board.slice();
        next[i] = board[i] === GRASS ? EMPTY : GRASS;
        sound.soft();
        haptic(15);
        commit(board, next, { credit: true });
      }, 420);
    }
    drag.current = dr;
  };
  const paintCell = (dr: Drag, i: number) => {
    if (dr.mode === 'paint' && dr.cur[i] === EMPTY) dr.cur[i] = GRASS;
    else if (dr.mode === 'erase' && dr.cur[i] === GRASS) dr.cur[i] = EMPTY;
  };
  const onMove = (e: React.PointerEvent) => {
    const dr = drag.current;
    if (!dr || dr.long) return;
    const j = cellAt(e.clientX, e.clientY);
    if (j < 0 || (j === dr.start && !dr.moved)) return;
    if (dr.start < 0 && !dr.moved && !dr.mode) dr.mode = modeFor(dr.cur[j]);
    if (!dr.mode) return;
    if (!dr.moved) {
      dr.moved = true;
      clearTimeout(dr.timer);
      if (dr.start >= 0) paintCell(dr, dr.start);
    }
    const before = dr.cur[j];
    paintCell(dr, j);
    if (before !== dr.cur[j]) {
      sound.soft();
      setPreview(dr.cur.slice());
    }
  };
  const onUp = () => {
    const dr = drag.current;
    drag.current = null;
    if (!dr) return;
    clearTimeout(dr.timer);
    setPreview(null);
    if (dr.long) return;
    if (dr.moved) {
      commit(dr.base, dr.cur, { credit: true });
      return;
    }
    if (dr.start < 0) return;
    const i = dr.start;
    const next = board.slice();
    next[i] = board[i] === EMPTY ? TENT : board[i] === TENT ? GRASS : EMPTY;
    if (next[i] === TENT) sound.place();
    else sound.soft();
    haptic();
    setLastSet(i);
    commit(board, next, { credit: true });
  };

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [state, ...f]);
    setState(past[past.length - 1]);
    setPast((h) => h.slice(0, -1));
    setWrong(new Set());
  };
  const redo = () => {
    if (!future.length) return;
    setPast((h) => [...h, state]);
    setState(future[0]);
    setFuture((f) => f.slice(1));
  };

  const check = () => {
    const w = wrongCells(board);
    if (!w.length) {
      setToast('No mistakes so far');
      return;
    }
    mistakesRef.current += w.length;
    setWrong(new Set(w));
    setToast(w.length === 1 ? 'One cell is wrong' : `${w.length} cells are wrong`);
  };

  const openHint = () => {
    const w = wrongCells(board);
    hintsRef.current += 1;
    setRecord('tents', n, (r) => { r.hints = hintsRef.current; });
    if (w.length) return setHint({ kind: 'mistake', cells: w, stage: 0 });
    const d = nextDeduction(p, board, 5, ls);
    setHint(d ? { kind: 'step', d, stage: 0 } : { kind: 'none', stage: 0 });
  };
  const applyHint = () => {
    if (!hint) return;
    const next = board.slice();
    if (hint.kind === 'mistake') for (const i of hint.cells) next[i] = EMPTY;
    else if (hint.kind === 'step') for (const s of hint.d.set) next[s.i] = s.v;
    setHint(null);
    commit(board, next, { credit: false });
  };

  // ---- Layout ----
  const width = useWidth();
  const height = useHeight();
  // Screen gutters (2 × 8, the board reaches into the padding), board padding (6 + 8), clue column (24).
  const avail = Math.min(width, 480) - 16 - 14 - 24;
  // Leave room above and below for the header, toolbar and hint panel.
  const tall = Math.floor((height - 330) / (p.rows + 0.7));
  const cell = Math.max(22, Math.min(60, Math.floor(avail / p.cols), tall));
  const clueSize = cell >= 34 ? 15 : 13;

  const highlight = new Set<number>();
  const focus = new Set<number>();
  if (hint?.kind === 'mistake') hint.cells.forEach((i) => highlight.add(i));
  if (hint?.kind === 'step') {
    hint.d.set.forEach((s) => highlight.add(s.i));
    if (hint.stage >= 1) {
      hint.d.focus.forEach((i) => focus.add(i));
      if (hint.d.line) {
        const l = ls.find((x) => x.kind === hint.d.line!.kind && x.index === hint.d.line!.index);
        l?.cells.forEach((i) => focus.add(i));
      }
    }
  }

  const lineState = (cells: number[], clue: number) => {
    const t = cells.filter((i) => shown[i] === TENT).length;
    return t > clue ? 'over' : t === clue && settings.showClueState ? 'done' : '';
  };
  const placed = shown.filter((v) => v === TENT).length;

  if (solved) return <Solved n={n} elapsed={elapsed} board={board} cell={Math.min(cell, 30)} newTechs={newTechs} />;

  return (
    <main className="screen" style={{ gap: 14, minHeight: '100dvh' }}>
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a className="round-btn" href="#/tents" aria-label="Back to Tents"><Back /></a>
        <div style={{ textAlign: 'center' }}>
          <div className="muted" style={{ fontSize: 13, fontWeight: 500 }}>Tents</div>
          <div style={{ fontSize: 22, fontWeight: 300, marginTop: -2 }}>No. <span style={{ fontWeight: 600 }} className="num">{n}</span></div>
        </div>
        <button className="round-btn" aria-label="Settings" onClick={() => setSettingsOpen(true)}><Sliders /></button>
      </nav>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, alignItems: 'center' }}>
        <span className="chip" style={{ background: 'var(--tents-tint)', color: 'var(--tents-ink)' }}>{GRADE_NAMES[pp.grade]}</span>
        <span className="num muted" style={{ fontSize: 13 }}>{fmt(elapsed)}</span>
        <span className="muted" style={{ fontSize: 13 }}>·</span>
        <span className="num muted" style={{ fontSize: 13 }}>{placed} of {p.trees.length} tents</span>
      </div>

      <div className="board-wrap" style={{ marginInline: -8 }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="board" style={{ padding: '10px 8px 8px 6px' }}>
          <div
            role="grid"
            aria-label={`Tents puzzle ${n}, ${p.rows} by ${p.cols}`}
            style={{ display: 'grid', gridTemplateColumns: `24px repeat(${p.cols}, ${cell}px)`, gridTemplateRows: `26px repeat(${p.rows}, ${cell}px)`, touchAction: 'none' }}
          >
            <div />
            {p.colClues.map((c, k) => (
              <div key={`c${k}`} className={`clue ${lineState(ls[p.rows + k].cells, c)}`} style={{ fontSize: clueSize }}>{c}</div>
            ))}
            {Array.from({ length: p.rows }, (_, r) => [
              <div key={`r${r}`} className={`clue ${lineState(ls[r].cells, p.rowClues[r])}`} style={{ fontSize: clueSize }}>{p.rowClues[r]}</div>,
              ...Array.from({ length: p.cols }, (_, c) => {
                const i = r * p.cols + c;
                const v = shown[i];
                const bg = wrong.has(i) ? 'color-mix(in srgb, var(--error) 22%, var(--card))'
                  : highlight.has(i) ? 'color-mix(in srgb, var(--tents) 20%, var(--card))'
                    : focus.has(i) ? 'color-mix(in srgb, var(--tents) 9%, var(--card))'
                      : v === GRASS ? 'var(--tents-grass)' : 'var(--card)';
                return (
                  <div
                    key={i}
                    data-i={i}
                    role="gridcell"
                    aria-label={`Row ${r + 1}, column ${c + 1}: ${v === TREE ? 'tree' : v === TENT ? 'tent' : v === GRASS ? 'grass' : 'empty'}`}
                    className={`cell${highlight.has(i) ? ' hl' : ''}`}
                    style={{ background: bg, boxShadow: `inset ${c ? 1 : 0}px ${r ? 1 : 0}px 0 var(--line)`, transition: 'background 160ms' }}
                  >
                    {v === TREE && <Tree size={cell * 0.84} />}
                    {v === TENT && <span key={`t${i}${lastSet === i ? 'x' : ''}`} className="pop" style={{ display: 'flex' }}><Tent size={cell * 0.82} /></span>}
                    {v === GRASS && <Grass size={cell * 0.7} />}
                  </div>
                );
              }),
            ])}
          </div>
        </div>
      </div>

      {toast && (
        <div role="status" style={{ position: 'fixed', left: '50%', bottom: 'calc(110px + env(safe-area-inset-bottom))', transform: 'translateX(-50%)', background: 'var(--hero)', color: 'var(--hero-ink)', padding: '10px 16px', borderRadius: 14, fontSize: 14, fontWeight: 500, zIndex: 30, animation: 'rise 200ms ease' }}>{toast}</div>
      )}

      {!hint && (
        <>
          <p className="muted" style={{ textAlign: 'center', fontSize: 13 }}>Tap to cycle. Hold or drag for grass.</p>
          <div className="toolbar">
            <button className="tool" onClick={undo} disabled={!past.length}><Undo />Undo</button>
            <button className="tool" onClick={redo} disabled={!future.length}><Redo />Redo</button>
            <button className="tool" onClick={openHint}><Bulb />Hint</button>
            <button className="tool" onClick={check}><Check />Check</button>
            <button className="tool" onClick={() => setRules(true)}><Help />Rules</button>
          </div>
        </>
      )}

      {hint && <HintPanel hint={hint} setStage={(s) => setHint({ ...hint, stage: s })} onApply={applyHint} onClose={() => setHint(null)} />}
      {rules && <Modal onClose={() => setRules(false)} title="How to play Tents"><TentsRules /></Modal>}
      {settingsOpen && <SettingsModal game="tents" onClose={() => setSettingsOpen(false)} />}
    </main>
  );
}

function HintPanel({ hint, setStage, onApply, onClose }: { hint: Hint; setStage: (s: number) => void; onApply: () => void; onClose: () => void }) {
  let title = '', body = '', tag = '';
  if (hint.kind === 'mistake') {
    title = 'Something is off';
    body = hint.stage === 0
      ? 'Before the next step: the highlighted cells don\'t match the solution.'
      : 'Clearing them gets you back on track. Everything else you have placed is right.';
  } else if (hint.kind === 'step') {
    const t = TECHNIQUE_BY_ID[hint.d.technique];
    title = t.name;
    tag = `Technique ${['no-tree', 'full-line', 'around-tent', 'only-spot', 'fill-line', 'line-count', 'what-if'].indexOf(t.id) + 1} of 7`;
    body = hint.stage === 0 ? 'Look at the highlighted cells. There is something you can be sure of here.' : t.summary;
  } else {
    title = 'Nothing to add';
    body = 'Every cell is already decided. Check your tents against the numbers.';
  }
  return (
    <section aria-label="Hint" style={{ background: 'var(--card)', borderRadius: 28, padding: '16px 20px 18px', boxShadow: '0 -8px 40px -12px rgba(29,27,23,.35)', animation: 'rise 220ms cubic-bezier(.2,.9,.25,1)' }}>
      {hint.kind !== 'none' && (
        <div className="seg">
          <button aria-pressed={hint.stage === 0} onClick={() => setStage(0)}>1 · Where</button>
          <button aria-pressed={hint.stage === 1} onClick={() => setStage(1)}>2 · Why</button>
          <button aria-pressed={false} onClick={onApply}>3 · Answer</button>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: 21, fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</h2>
        {tag && <span className="chip" style={{ background: 'var(--tents-tint)', color: 'var(--tents-ink)' }}>{tag}</span>}
      </div>
      <p style={{ marginTop: 8, fontSize: 15, lineHeight: 1.45, color: 'var(--ink-2)' }}>{body}</p>
      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <button className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }} onClick={onApply} disabled={hint.kind === 'none'}>Show answer</button>
        <button className="big-btn" style={{ background: 'var(--tents)', color: '#fff' }} onClick={onClose}>Got it</button>
      </div>
    </section>
  );
}

function Solved({ n, elapsed, board, cell, newTechs }: { n: number; elapsed: number; board: Board; cell: number; newTechs: string[] }) {
  const pp = getPuzzle(n)!;
  const r = record(getData(), 'tents', n);
  const next = n < PACK.puzzles.length ? n + 1 : null;
  const used = getData().techniques.tents ?? {};
  const masteredCount = Object.values(used).filter((v) => v >= MASTERY).length;
  return (
    <main className="screen" style={{ background: 'var(--tents-tint)', maxWidth: 'none', alignItems: 'center' }}>
      <div style={{ width: '100%', maxWidth: 448, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, flex: 1 }}>
        <div className="board" style={{ padding: 10, marginTop: 12, animation: 'pop 380ms cubic-bezier(.3,1.4,.5,1)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${pp.cols}, ${cell}px)` }}>
            {Array.from(board, (v, i) => (
              <div key={i} className="cell" style={{ width: cell, height: cell, background: v === GRASS ? 'var(--tents-grass)' : 'var(--card)', boxShadow: `inset ${i % pp.cols ? 1 : 0}px ${i >= pp.cols ? 1 : 0}px 0 var(--line)` }}>
                {v === TREE && <Tree size={cell * 0.84} />}
                {v === TENT && <Tent size={cell * 0.82} />}
              </div>
            ))}
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 15, color: 'var(--tents-ink)', fontWeight: 500 }}>Tents · No. {n}</div>
          <h1 style={{ fontSize: 40, fontWeight: 600, letterSpacing: '-0.02em' }}>Solved</h1>
        </div>
        <section style={{ marginTop: 'auto', width: '100%', background: 'var(--card)', borderRadius: 28, padding: 18, display: 'flex', flexDirection: 'column', gap: 14, boxShadow: 'var(--shadow)' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {[[fmt(elapsed), 'Time'], [String(r.hints), 'Hints'], [String(r.mistakes), 'Mistakes']].map(([v, l]) => (
              <div key={l} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '12px 0', borderRadius: 16, background: 'var(--sunk)' }}>
                <span className="num" style={{ fontSize: 22, fontWeight: 600 }}>{v}</span>
                <span className="muted" style={{ fontSize: 12 }}>{l}</span>
              </div>
            ))}
          </div>
          {(newTechs.length > 0 || (r.hints === 0 && r.mistakes === 0)) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, background: 'var(--tents-tint)' }}>
              <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="16" fill="var(--tents)" /><path d="M10 17.5l4.5 4.5L24 12.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{newTechs.length ? `Mastered: ${newTechs.join(', ')}` : 'Clean solve'}</div>
                <div style={{ fontSize: 13, color: 'var(--tents-ink)' }}>{newTechs.length ? `${masteredCount} of 7 Tents techniques mastered` : 'No hints, no mistakes'}</div>
              </div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <a href="#/tents" className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }}>All puzzles</a>
            {next && <a href={`#/tents/${next}`} className="big-btn" style={{ background: 'var(--tents)', color: '#fff', flex: 1.4 }}>Next: No. {next} <Arrow /></a>}
          </div>
        </section>
      </div>
    </main>
  );
}
