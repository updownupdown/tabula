import { TentsDemo } from '../Demo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board, emptyBoard, EMPTY, GRASS, lines, matchesSolution, TENT, TREE } from '../../engine/tents/model';
import { AUTO, Mask } from '../../engine/tents/autograss';
import { attribute, Deduction, nextDeduction, TECHNIQUE_BY_ID } from '../../engine/tents/solver';
import { Back, Bulb, Help, Check, Grass, Redo, Reset, Tent, Tree, Undo } from '../icons';
import { ResultCard, useWinFlip } from '../win';
import { getData, knows, noteUse, record, setRecord, update, useData } from '../store';
import { HelpLine } from '../HelpLine';
import { PlayHeader, PuzzleTitle } from '../PlayHeader';
import { Confirm, Modal } from '../Settings';
import { buzz, sound, haptic } from '../sound';
import { MASTERY } from '../TentsList';
import { getPuzzle, PACK, solutionBoard, toPuzzle } from './pack';
import type { PackPuzzle } from '../../packs/types';
import type { Slot } from '../../puzzles/PuzzlePlayer';
import { TentsRules } from './Rules';
import { deferAltUp, holdMs, press } from '../../puzzles/kit';
import { makeHover } from '../hover';
import { playLayout, useBoardRoom, useViewport } from '../layout';
import { HELP_ROOM } from '../HelpLine';
import { useShortcuts } from '../keys';
import { ComputerTips } from '../ComputerTips';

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

export function TentsGame({ n }: { n: number }) {
  const pp = getPuzzle(n);
  if (!pp) {
    return (
      <main className="screen">
        <a className="round-btn" href="#/tents" aria-label="Back"><Back /></a>
        <p>There is no Tents #{n} yet.</p>
      </main>
    );
  }
  const next = n < PACK.puzzles.length ? n + 1 : null;
  const slot: TentsSlot = {
    key: `tents${n}`,
    pp,
    get: () => record(getData(), 'tents', n),
    set: (fn) => setRecord('tents', n, fn),
    opened: () => update((d) => { d.lastPlayed = { type: 'tents', n }; d.lastN = { ...d.lastN, ['tents']: n }; }),
    title: <PuzzleTitle n={n} grade={pp.grade} />,
    label: `Tents puzzle ${n}`,
    back: '#/tents',
    next: next ? { label: `Next: #${next}`, href: `#/tents/${next}` } : null,
  };
  return <Game key={n} slot={slot} />;
}

/** A numbered Tents puzzle or an Endless one: see Slot in puzzles/PuzzlePlayer. */
export type TentsSlot = Omit<Slot, 'e'> & { pp: PackPuzzle; label: string };

export function Game({ slot }: { slot: TentsSlot }) {
  const pp = slot.pp;
  const p = useMemo(() => toPuzzle(pp), [pp]);
  const ls = useMemo(() => lines(p), [p]);
  const sol = useMemo(() => solutionBoard(pp), [pp]);
  const data = useData();
  const timer = data.settings.showTimer !== false;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rec0 = useMemo(() => slot.get(), [slot.key]);

  const [state, setState] = useState<St>(() => {
    // A board in progress is restored, a replay of a solved puzzle included (solving clears the board).
    const b = rec0.board ? decode(rec0.board) : emptyBoard(p);
    const mask: Mask = new Uint8Array(b.length);
    if (rec0.board) for (const i of rec0.auto ?? []) if (b[i] === GRASS) mask[i] = AUTO;
    return { b, mask };
  });
  const board = state.b;
  // Trees give a small rustle when a tent is pitched beside them.
  const prevBoard = useRef(board);
  const sway = useRef<Record<number, number>>({});
  if (prevBoard.current !== board) {
    const before = prevBoard.current;
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== TENT || before[i] === TENT) continue;
      const r = Math.floor(i / p.cols), c = i % p.cols;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= p.rows || cc >= p.cols) continue;
        const t = rr * p.cols + cc;
        if (board[t] === TREE) sway.current[t] = (sway.current[t] ?? 0) + 1;
      }
    }
    prevBoard.current = board;
  }
  const setBoard = (b: Board) => setState({ b, mask: new Uint8Array(b.length) });
  const [preview, setPreview] = useState<Board | null>(null);
  const [past, setPast] = useState<St[]>([]);
  const [future, setFuture] = useState<St[]>([]);
  const [elapsed, setElapsed] = useState(rec0.board ? rec0.elapsed : 0);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState<Hint | null>(null);
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [rules, setRules] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const emptyB = useMemo(() => emptyBoard(p), [p]);
  const [newTechs, setNewTechs] = useState<string[]>([]);
  const hintsRef = useRef(rec0.board ? rec0.hints : 0);
  const mistakesRef = useRef(rec0.board ? rec0.mistakes : 0);

  const shown = preview ?? board;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { slot.opened?.(); }, [slot.key]);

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
      slot.set((r) => {
        r.board = encode(board);
        r.auto = state.mask.reduce<number[]>((a, v, i) => (v === AUTO ? (a.push(i), a) : a), []);
        r.elapsed = elapsed;
        r.hints = hintsRef.current;
        r.mistakes = mistakesRef.current;
      });
    }, 300);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, state.mask, elapsed, slot.key, solved]);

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
    buzz.win();
    slot.set((r) => {
      r.solved = true;
      r.board = undefined;
      r.auto = undefined;
      r.elapsed = 0;
      r.bestMs = r.bestMs ? Math.min(r.bestMs, elapsed) : elapsed;
      r.clean = (r.clean ?? false) || (hintsRef.current === 0 && mistakesRef.current === 0);
      r.hints = hintsRef.current;
      r.mistakes = mistakesRef.current;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot.key, elapsed]);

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
    // Right-click or Shift-click marks grass at once, like a long press.
    press.alt = e.button === 2 || e.shiftKey;
    const i = cellAt(e.clientX, e.clientY);
    if (i >= 0 && board[i] === TREE) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const dr: Drag = { start: i, mode: i >= 0 ? modeFor(board[i]) : null, moved: false, base: board, cur: board.slice(), long: false };
    if (i >= 0 && press.alt && dr.mode) {
      // Right-click: grass (or clear it) at once, and a right-drag paints it on.
      dr.moved = true;
      paintCell(dr, i);
      setPreview(dr.cur.slice());
    } else if (i >= 0) {
      dr.timer = setTimeout(() => {
        if (drag.current !== dr || dr.moved) return;
        // Long press: grass (or clear it if it's already grass).
        dr.long = true;
        const next = board.slice();
        next[i] = board[i] === GRASS ? EMPTY : GRASS;
        sound.soft();
        haptic(15);
        noteUse('tents', 'grass');
        commit(board, next, { credit: true });
      }, holdMs(420));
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
      if (dr.mode === 'paint') noteUse('tents', 'grass');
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
    noteUse('tents', 'tap');
    commit(board, next, { credit: true });
  };

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [state, ...f]);
    setState(past[past.length - 1]);
    setPast((h) => h.slice(0, -1));
    setWrong(new Set());
  };
  const reset = () => {
    setPast((h) => [...h.slice(-199), state]);
    setFuture([]);
    setState({ b: emptyB.slice(), mask: new Uint8Array(emptyB.length) });
    setWrong(new Set());
    setElapsed(0);
    sound.soft();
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
    slot.set((r) => { r.hints = hintsRef.current; });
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
  const vp = useViewport();
  const lay = playLayout(vp, 32);
  // Screen gutters (2 × 16, same as the header), board padding (6 + 8), clue column (24).
  const avail = lay.width - 14 - 24;
  // The board fills the room between the header and the toolbar (less the count line, the clue
  // row and the board's padding), keeping clear of the controls card while it may show.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [helpAtStart] = useState(() => !knows(getData(), 'tents', { tap: 4, grass: 2 }));
  const room = useBoardRoom(wrapRef, vp, lay.wide) - (helpAtStart && !lay.wide ? 2 * HELP_ROOM : 0);
  const tall = Math.floor((room - 30 - 28 - 10) / p.rows);
  const cell = Math.max(22, Math.min(60 * lay.big, Math.floor(avail / p.cols), tall));
  const clueSize = cell >= 34 ? 15 : 13;
  const boardRef = useRef<HTMLDivElement>(null);
  const hover = useRef<ReturnType<typeof makeHover> | null>(null);
  useEffect(() => {
    if (!boardRef.current) return;
    hover.current = makeHover(boardRef.current, false);
    return () => { boardRef.current?.querySelector('.hover-ring')?.remove(); hover.current = null; };
  }, []);
  const cardRef = useRef<HTMLElement>(null);
  useWinFlip(solved, boardRef, cardRef);
  const rec = slot.get();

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
    return t > clue ? 'over' : t === clue ? 'done' : '';
  };


  useShortcuts({
    undo: () => { if (!hint && !solved) undo(); },
    redo: () => { if (!hint && !solved) redo(); },
    hint: () => { if (!hint && !solved && !rules) openHint(); },
    check: () => { if (!hint && !solved && !rules) check(); },
    escape: () => { if (rules) setRules(false); else if (hint) setHint(null); },
    help: () => setRules(true),
  });

  return (
    <main className={`screen play${lay.wide ? ' wide' : ''}`} style={{ gap: 14, minHeight: '100dvh' }}>
      <PlayHeader back={slot.back} backLabel="Back to Tents" name="Tents" title={slot.title}
        right={<>
          {timer && <span className="timer">{fmt(elapsed)}</span>}
          <button className="round-btn" aria-label="How to play" onClick={() => setRules(true)}><Help /></button>
        </>} />

      <div className="board-wrap fit" ref={wrapRef} style={{ flexDirection: 'column' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUpCapture={(e) => deferAltUp(e)} onPointerUp={() => { onUp(); press.alt = false; }} onPointerCancel={() => { onUp(); press.alt = false; }} onContextMenu={(e) => e.preventDefault()}>
        {!solved && <div className="pz-count num">{shown.filter((x) => x === TENT).length} of {shown.filter((x) => x === TREE).length} tents</div>}
        <div ref={boardRef} className="board" style={{ padding: '2px 8px 8px 2px', position: 'relative' }}
          onPointerMove={(ev) => { if (ev.pointerType === 'mouse') { if (hint || solved) hover.current?.hide(); else hover.current?.move(ev); } }}
          onPointerLeave={() => hover.current?.hide()}>
          <div
            role="grid"
            aria-label={`${slot.label}, ${p.rows} by ${p.cols}`}
            style={{ display: 'grid', gridTemplateColumns: `28px repeat(${p.cols}, ${cell}px)`, gridTemplateRows: `28px repeat(${p.rows}, ${cell}px)`, touchAction: 'none' }}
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
                      : v === GRASS || v === TREE || v === TENT ? 'var(--tents-grass)' : 'var(--card)';
                return (
                  <div
                    key={i}
                    data-i={i}
                    role="gridcell"
                    aria-label={`Row ${r + 1}, column ${c + 1}: ${v === TREE ? 'tree' : v === TENT ? 'tent' : v === GRASS ? 'grass' : 'empty'}`}
                    className={`cell${highlight.has(i) ? ' hl' : ''}`}
                    style={{ background: bg, boxShadow: `inset ${c ? 1 : 0}px ${r ? 1 : 0}px 0 var(--line)`, transition: 'background 160ms' }}
                  >
                    {v === TREE && (
                      <span key={sway.current[i] ?? 0} className={solved ? 'tree-wave' : sway.current[i] ? 'tree-sway' : undefined}
                        style={{ display: 'flex', animationDelay: solved ? `${(r + c) * 55}ms` : undefined }}><Tree size={cell * 0.84} /></span>
                    )}
                    {v === TENT && <span className="tent-pitch" style={{ display: 'flex' }}><Tent size={cell * 0.82} /></span>}
                    {v === GRASS && <span className="grass-grow" style={{ display: 'flex' }}><Grass size={cell * 0.7} /></span>}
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

      <div className="play-side">
      {solved && (
        <ResultCard cardRef={cardRef} name="Tents" time={timer ? fmt(elapsed) : null} hints={rec.hints} mistakes={rec.mistakes}
          newMastered={newTechs.length}
          theme={{ accent: 'var(--tents)', tint: 'var(--tents-tint)', ink: 'var(--tents-ink)' }} listHref={slot.back} listLabel={slot.listLabel} next={slot.next} />
      )}

      {!hint && !solved && (
        <div className="dock">
          <HelpLine text="Tap to cycle. Hold or drag for grass." known={knows(data, 'tents', { tap: 4, grass: 2 })} />
          <div className="toolbar">
            <button className="tool" onClick={undo} disabled={!past.length}><Undo />Undo</button>
            <button className="tool" onClick={redo} disabled={!future.length}><Redo />Redo</button>
            <button className="tool" onClick={openHint}><Bulb />Hint</button>
            <button className="tool" onClick={check}><Check />Check</button>
            <button className="tool" onClick={() => setConfirmReset(true)} disabled={board.every((v, i) => v === emptyB[i])}><Reset />Reset</button>
          </div>
        </div>
      )}

      {hint && <HintPanel hint={hint} setStage={(s) => setHint({ ...hint, stage: s })} onApply={applyHint} onClose={() => setHint(null)} />}
      </div>
      {rules && <Modal onClose={() => setRules(false)} title="How to play Tents"><TentsDemo /><TentsRules /><ComputerTips kind="puzzle" /></Modal>}
      {confirmReset && <Confirm title="Start over?" body="This clears everything on the board and restarts the timer. You can still undo it." yes="Start over" onYes={reset} onClose={() => setConfirmReset(false)} />}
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

