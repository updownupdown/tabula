import { PuzzleDemo } from '../app/Demo';
import { ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Back, Bulb, Check, Help, Redo, Reset, Undo } from '../app/icons';
import { HelpLine } from '../app/HelpLine';
import { PlayHeader, PuzzleTitle } from '../app/PlayHeader';
import { ResultCard, useWinFlip } from '../app/win';
import { getData, knows, noteUse, PuzzleRecord, record, setRecord, update, useData } from '../app/store';
import { Confirm, Modal } from '../app/Settings';
import { buzz, haptic, sound } from '../app/sound';
import { cloneSt, dec, Deduction, deferAltUp, enc, Marks, optsFor, PackEntry, press, PuzzleDef, sameSt, St } from './kit';
import { cellPx, makeHover } from '../app/hover';
import { BigCtx, PHONE_GROW, playLayout, useBoardRoom, useFit, useViewport } from '../app/layout';
import { HELP_ROOM } from '../app/HelpLine';
import { useShortcuts } from '../app/keys';
import { ComputerTips } from '../app/ComputerTips';

/** Boards drawn on lines and edges, where a cell outline would mislead. */
const LINE_BOARDS = new Set(['loop', 'pearls', 'tracks', 'links', 'bridges', 'detour', 'signpost', 'numpath', 'rects', 'dominoes']);

export const MASTERY = 3;

/** True once this puzzle's pack has arrived (fetching it the first time). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function usePack(def: PuzzleDef<any, any>) {
  const [ready, setReady] = useState(def.pack.loaded);
  useEffect(() => {
    if (ready) return;
    let live = true;
    def.pack.ensure().then(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [def, ready]);
  return ready;
}

type Hint =
  | { kind: 'mistake'; cells: number[]; stage: number }
  | { kind: 'step'; d: Deduction; stage: number }
  | { kind: 'none'; stage: number };

export function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}


// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PuzzlePlayer({ def, n }: { def: PuzzleDef<any, any>; n: number }) {
  const ready = usePack(def);
  const e = def.pack.puzzles[n - 1];
  if (!ready && e) return <main className="screen" aria-busy="true" />;
  if (!e) {
    return (
      <main className="screen">
        <a className="round-btn" href={`#/${def.id}`} aria-label="Back"><Back /></a>
        <p>There is no {def.name} #{n} yet.</p>
      </main>
    );
  }
  const next = n < def.pack.puzzles.length ? n + 1 : null;
  const slot: Slot = {
    key: `${def.id}${n}`,
    e,
    get: () => record(getData(), def.id, n),
    set: (fn) => setRecord(def.id, n, fn),
    opened: () => update((d) => { d.lastPlayed = { type: def.id, n }; d.lastN = { ...d.lastN, [def.id]: n }; }),
    title: <PuzzleTitle n={n} grade={e.grade} />,
    back: `#/${def.id}`,
    next: next ? { label: `Next: #${next}`, href: `#/${def.id}/${next}` } : null,
  };
  return <Game key={slot.key} def={def} slot={slot} />;
}

/**
 * Where a puzzle comes from and where its progress goes: a numbered puzzle
 * from the pack, or an Endless one (see endless/EndlessPlayer).
 */
export interface Slot {
  key: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  e: PackEntry<any>;
  get: () => PuzzleRecord;
  set: (fn: (r: PuzzleRecord) => void) => void;
  /** Called once when the puzzle opens. */
  opened?: () => void;
  title: ReactNode;
  back: string;
  /** The result card's main button. */
  next: { label: string; href?: string; onClick?: () => void } | null;
  listLabel?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Game({ def, slot }: { def: PuzzleDef<any, any>; slot: Slot }) {
  const e = slot.e;
  const p = useMemo(() => def.load(e), [def, e]);
  const sol = useMemo(() => Uint8Array.from(e.sol), [e]);
  const data = useData();
  const timer = data.settings.showTimer !== false;
  const opts = optsFor(def, data.puzzleOpts?.[def.id]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rec0 = useMemo(() => slot.get(), [slot.key]);
  const fresh = useMemo(() => def.empty(p), [def, p]);

  // A board in progress is restored, a replay of a solved puzzle included (solving clears the board).
  const resumed = useMemo(() => (rec0.board ? dec(rec0.board, fresh.v.length, !!fresh.notes) : null), [rec0, fresh]);
  const [st, setSt] = useState<St>(() => resumed ?? cloneSt(fresh));
  const [prev, setPreview] = useState<St | null>(null);
  const [past, setPast] = useState<St[]>([]);
  const [future, setFuture] = useState<St[]>([]);
  const [elapsed, setElapsed] = useState(resumed ? rec0.elapsed : 0);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState<Hint | null>(null);
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [modal, setModal] = useState<null | 'rules' | 'settings' | 'reset'>(null);
  const [newTechs, setNewTechs] = useState<string[]>([]);
  const hintsRef = useRef(resumed ? rec0.hints : 0);
  const mistakesRef = useRef(resumed ? rec0.mistakes : 0);
  const shown = prev ?? st;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { slot.opened?.(); }, [slot.key]);

  useEffect(() => {
    if (solved) return;
    const id = setInterval(() => { if (document.visibilityState === 'visible') setElapsed((x) => x + 1000); }, 1000);
    return () => clearInterval(id);
  }, [solved]);

  useEffect(() => {
    if (solved) return;
    const t = setTimeout(() => {
      slot.set((r) => {
        r.board = enc(st);
        r.elapsed = elapsed;
        r.hints = hintsRef.current;
        r.mistakes = mistakesRef.current;
      });
    }, 300);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, elapsed, slot.key, solved]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const finish = useCallback((final: St) => {
    setSt(def.finish ? def.finish(p, final, sol) : final);
    setSolved(true);
    setHint(null);
    sound.solved();
    buzz.win();
    slot.set((r) => {
      r.solved = true;
      r.board = undefined;
      r.elapsed = 0;
      r.bestMs = r.bestMs ? Math.min(r.bestMs, elapsed) : elapsed;
      r.clean = (r.clean ?? false) || (hintsRef.current === 0 && mistakesRef.current === 0);
      r.hints = hintsRef.current;
      r.mistakes = mistakesRef.current;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def, p, sol, slot.key, elapsed]);

  /** Give technique credit for correct placements the player reasoned out themselves. */
  const credit = useCallback((before: St, after: St) => {
    if (def.wrong(p, before, sol).length) return;
    const changed: { i: number; v: number }[] = [];
    for (let i = 0; i < after.v.length; i++) if (after.v[i] !== before.v[i] && after.v[i] && after.v[i] === sol[i]) changed.push({ i, v: after.v[i] });
    if (!changed.length || changed.length > (def.creditMax ?? 3)) return;
    const ds = def.deductions(p, before);
    const fresh: string[] = [];
    update((d) => {
      d.techniques[def.id] ??= {};
      for (const c of changed) {
        const hit = ds.find((x) => x.set.some((s) => s.i === c.i && s.v === c.v));
        if (!hit) continue;
        const prior = d.techniques[def.id][hit.technique] ?? 0;
        d.techniques[def.id][hit.technique] = prior + 1;
        if (prior + 1 === MASTERY) fresh.push(def.techniques.find((t) => t.id === hit.technique)!.name);
      }
    });
    if (fresh.length) setNewTechs((t) => [...t, ...fresh]);
  }, [def, p, sol]);

  const commit = useCallback((next: St, how: 'place' | 'soft' | 'none' = 'soft', byHint = false) => {
    setPreview(null);
    if (sameSt(next, st)) return;
    if (how === 'place') { sound.place(); haptic(); } else if (how === 'soft') sound.soft();
    setPast((h) => [...h.slice(-199), st]);
    setFuture([]);
    setSt(next);
    setWrong(new Set());
    // Credit needs the solver, which can take a moment on big boards: do it after the move has painted.
    if (!byHint) { const before = st; setTimeout(() => credit(before, next), 30); noteUse(def.id, 'move'); }
    if (!byHint && def.mistakes) mistakesRef.current += def.mistakes(p, st, next);
    if (def.solved(p, next, sol)) finish(next);
  }, [st, def, p, sol, credit, finish]);

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [st, ...f]);
    setSt(past[past.length - 1]);
    setPast((h) => h.slice(0, -1));
    setWrong(new Set());
  };
  const reset = () => {
    setPast((h) => [...h.slice(-199), st]);
    setFuture([]);
    setSt(cloneSt(fresh));
    setWrong(new Set());
    setElapsed(0);
    sound.soft();
  };
  const redo = () => {
    if (!future.length) return;
    setPast((h) => [...h, st]);
    setSt(future[0]);
    setFuture((f) => f.slice(1));
  };

  const check = () => {
    const w = def.wrong(p, st, sol);
    if (!w.length) return setToast('No mistakes so far');
    mistakesRef.current += w.length;
    setWrong(new Set(w));
    setToast(w.length === 1 ? 'One is wrong' : `${w.length} are wrong`);
  };

  const openHint = () => {
    const w = def.wrong(p, st, sol);
    hintsRef.current += 1;
    slot.set((r) => { r.hints = hintsRef.current; });
    if (w.length) return setHint({ kind: 'mistake', cells: w, stage: 0 });
    const d = def.deductions(p, st)[0];
    setHint(d ? { kind: 'step', d, stage: 0 } : { kind: 'none', stage: 0 });
  };
  const applyHint = () => {
    if (!hint) return;
    let next = cloneSt(st);
    if (hint.kind === 'mistake') for (const i of hint.cells) { next.v[i] = 0; }
    else if (hint.kind === 'step') next = def.applyHint ? def.applyHint(p, st, hint.d) : (() => { for (const s of hint.d.set) next.v[s.i] = s.v; return next; })();
    setHint(null);
    commit(next, 'soft', true);
  };

  useShortcuts({
    undo: () => { if (!hint && !solved) undo(); },
    redo: () => { if (!hint && !solved) redo(); },
    hint: () => { if (!hint && !solved && !modal) openHint(); },
    check: () => { if (!hint && !solved && !modal) check(); },
    escape: () => { if (modal) setModal(null); else if (hint) setHint(null); },
    help: () => setModal('rules'),
  });

  const vp = useViewport();
  const lay = playLayout(vp, 32);
  // The board takes the room between the header and the toolbar, centred in it. The controls
  // card floats just above the toolbar, so room for it is kept on both sides from the start.
  const wrapRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [helpAtStart] = useState(() => !knows(getData(), def.id, { move: 12 }));
  const room = useBoardRoom(wrapRef, vp, lay.wide) - (helpAtStart && !lay.wide ? 2 * HELP_ROOM : 0);
  const marks: Marks = { hl: new Set(), focus: new Set(), wrong };
  if (hint?.kind === 'mistake') hint.cells.forEach((i) => marks.hl.add(i));
  if (hint?.kind === 'step') {
    hint.d.set.forEach((s) => marks.hl.add(s.i));
    if (hint.stage >= 1) hint.d.focus.forEach((i) => marks.focus.add(i));
  }
  const Board = def.Board;
  // Zoom for boards whose cells are too small to hit reliably (under 30 px on a phone).
  const [zoom, setZoom] = useState(false);
  const [small, setSmall] = useState(false);
  const port = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (zoom || !boardRef.current) return;
    const px = cellPx(boardRef.current);
    setSmall(px !== null && px < 30);
  });
  const ZOOM = 2;
  const fit = useFit(groupRef, room, zoom || solved);
  const avail = zoom ? lay.width * ZOOM : lay.width * fit;
  const big = lay.big * PHONE_GROW * fit;
  const pan = (dx: number, dy: number) => {
    const el = port.current;
    if (el) el.scrollBy({ left: dx * el.clientWidth * 0.5, top: dy * el.clientHeight * 0.5, behavior: 'smooth' });
  };
  const boardRef = useRef<HTMLDivElement>(null);
  const hover = useRef<ReturnType<typeof makeHover> | null>(null);
  useEffect(() => {
    if (!boardRef.current) return;
    const h = makeHover(boardRef.current, LINE_BOARDS.has(def.id));
    hover.current = h;
    return () => { boardRef.current?.querySelector('.hover-ring')?.remove(); hover.current = null; };
  }, [def.id]);
  const count = def.count?.(p, shown);
  const cardRef = useRef<HTMLElement>(null);
  useWinFlip(solved, boardRef, cardRef);
  const rec = slot.get();


  return (
    <main className={`screen play${lay.wide ? ' wide' : ''}`} style={{ gap: 14, minHeight: '100dvh', ['--accent' as string]: def.theme.accent, ['--accent-tint' as string]: def.theme.tint, ['--accent-ink' as string]: def.theme.ink, ['--pen' as string]: def.theme.pen ?? def.theme.accent }}>
      <PlayHeader back={slot.back} backLabel={`Back to ${def.name}`} name={def.name} title={slot.title}
        right={<>
          {timer && <span className="timer">{fmt(elapsed)}</span>}
          <button className="round-btn" aria-label="How to play" onClick={() => setModal('rules')}><Help /></button>
        </>} />

      <div className="board-wrap fit" ref={wrapRef} style={{ flexDirection: 'column' }}>
        <div ref={groupRef} className="board-group">
        {!solved && count && <div className="pz-count num">{count}</div>}
        <div ref={boardRef} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}
          onPointerMove={(ev) => { if (ev.pointerType === 'mouse') { if (hint || solved) hover.current?.hide(); else hover.current?.move(ev); } }}
          onPointerLeave={() => hover.current?.hide()} role="group" aria-label={`${def.name} board`}
          // A right-click or Shift-click is the board's other mark (see press in kit).
          onPointerDownCapture={(ev) => { press.alt = ev.button === 2 || ev.shiftKey; }}
          onPointerUpCapture={(ev) => deferAltUp(ev)}
          onPointerUp={(ev) => { if ((ev.nativeEvent as PointerEvent & { again?: boolean }).again || !press.alt) setTimeout(() => { press.alt = false; }); }}
          onPointerCancel={() => { press.alt = false; }}
          onContextMenu={(ev) => ev.preventDefault()}>
          {zoom ? (
            <div ref={port} className="zoom-port" style={{ width: lay.width, height: Math.min(lay.width * 1.1, window.innerHeight - 330) }}>
              <BigCtx.Provider value={lay.big * ZOOM}>
                <Board p={p} st={shown} commit={commit} preview={setPreview} marks={marks} width={avail} readOnly={!!hint || solved} solved={solved} opts={opts} />
              </BigCtx.Provider>
            </div>
          ) : (
            <BigCtx.Provider value={big}>
              <Board p={p} st={shown} commit={commit} preview={setPreview} marks={marks} width={avail} readOnly={!!hint || solved} solved={solved} opts={opts} />
            </BigCtx.Provider>
          )}
        </div>
        </div>
      </div>

      {toast && <div role="status" className="toast">{toast}</div>}

      <div className="play-side">
      {solved && (
        <ResultCard cardRef={cardRef} name={def.name} time={timer ? fmt(elapsed) : null} hints={rec.hints} mistakes={rec.mistakes}
          newMastered={newTechs.length}
          theme={def.theme} listHref={slot.back} listLabel={slot.listLabel} next={slot.next} />
      )}

      {!hint && !solved && (
        <div className="dock">
          <HelpLine text={def.howTo} known={knows(data, def.id, { move: 12 })} />
          {zoom && (
            <div className="zoom-pad" role="group" aria-label="Move around the board">
              <button className="round-btn" aria-label="Left" onClick={() => pan(-1, 0)}><Back /></button>
              <button className="round-btn" aria-label="Up" onClick={() => pan(0, -1)}><span style={{ display: 'flex', transform: 'rotate(90deg)' }}><Back /></span></button>
              <button className="round-btn" aria-label="Down" onClick={() => pan(0, 1)}><span style={{ display: 'flex', transform: 'rotate(-90deg)' }}><Back /></span></button>
              <button className="round-btn" aria-label="Right" onClick={() => pan(1, 0)}><span style={{ display: 'flex', transform: 'scaleX(-1)' }}><Back /></span></button>
            </div>
          )}
          <div className="toolbar">
            <button className="tool" onClick={undo} disabled={!past.length}><Undo />Undo</button>
            <button className="tool" onClick={redo} disabled={!future.length}><Redo />Redo</button>
            <button className="tool" onClick={openHint}><Bulb />Hint</button>
            <button className="tool" onClick={check}><Check />Check</button>
            {(small || zoom) && <button className="tool" aria-pressed={zoom} onClick={() => setZoom(!zoom)}><ZoomIcon out={zoom} />{zoom ? 'Zoom out' : 'Zoom'}</button>}
            <button className="tool" onClick={() => setModal('reset')} disabled={sameSt(st, fresh)}><Reset />Reset</button>
          </div>
        </div>
      )}

      {hint && <HintPanel def={def} hint={hint} setStage={(s) => setHint({ ...hint, stage: s })} onApply={applyHint} onClose={() => setHint(null)} />}
      </div>
      {modal === 'rules' && <Modal onClose={() => setModal(null)} title={`How to play ${def.name}`}><PuzzleDemo def={def} /><def.Rules /><ComputerTips kind="puzzle" /></Modal>}
      {modal === 'reset' && <Confirm title="Start over?" body="This clears everything on the board and restarts the timer. You can still undo it." yes="Start over" onYes={reset} onClose={() => setModal(null)} />}
    </main>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function HintPanel({ def, hint, setStage, onApply, onClose }: { def: PuzzleDef<any, any>; hint: Hint; setStage: (s: number) => void; onApply: () => void; onClose: () => void }) {
  let title = '', body = '', tag = '';
  if (hint.kind === 'mistake') {
    title = 'Something is off';
    body = hint.stage === 0 ? 'Before the next step: the highlighted spots don\'t match the solution.' : 'Clearing them gets you back on track. Everything else you have placed is right.';
  } else if (hint.kind === 'step') {
    const k = def.techniques.findIndex((t) => t.id === hint.d.technique);
    const t = def.techniques[k];
    title = t.name;
    tag = `Technique ${k + 1} of ${def.techniques.length}`;
    body = hint.stage === 0 ? 'Look at the highlighted spot. There is something you can be sure of here.' : t.summary;
  } else {
    title = 'Nothing to add';
    body = 'Everything is already decided. Check your answers against the clues.';
  }
  return (
    <section aria-label="Hint" className="hint-panel">
      {hint.kind !== 'none' && (
        <div className="seg">
          <button aria-pressed={hint.stage === 0} onClick={() => setStage(0)}>1 · Where</button>
          <button aria-pressed={hint.stage === 1} onClick={() => setStage(1)}>2 · Why</button>
          <button aria-pressed={false} onClick={onApply}>3 · Answer</button>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: 21, fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</h2>
        {tag && <span className="chip" style={{ background: def.theme.tint, color: def.theme.ink }}>{tag}</span>}
      </div>
      <p style={{ marginTop: 8, fontSize: 15, lineHeight: 1.45, color: 'var(--ink-2)' }}>{body}</p>
      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <button className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }} onClick={onApply} disabled={hint.kind === 'none'}>Show answer</button>
        <button className="big-btn" style={{ background: def.theme.accent, color: '#fff' }} onClick={onClose}>Got it</button>
      </div>
    </section>
  );
}


const ZoomIcon = ({ out }: { out: boolean }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L20 20M7.5 10.5h6" />{!out && <path d="M10.5 7.5v6" />}
  </svg>
);
