import { PlayHeader } from '../app/PlayHeader';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Arrow, Back, Bulb, Help, Undo } from '../app/icons';
import { buzz, haptic, sound } from '../app/sound';
import { useKeepAwake } from '../app/wake';
import { gameRecord, getData, notePlayed, setGame } from '../app/store';
import { LEVEL_COLOURS } from '../app/GameHome';
import { assess, chooseMove, GameDef, LEVELS, rollDice, Side, swings } from './kit';
import { ENGINES } from './engines';
import { BigCtx, playLayout, useViewport } from '../app/layout';
import { useShortcuts } from '../app/keys';
import { GameHowTo } from './GameHowTo';

let worker: Worker | null | undefined;
let seq = 0;
/** Requests sent to the worker: how to answer each one, and how to work it out here if the worker fails. */
const waiting = new Map<number, { done: (m: unknown) => void; fallback: () => unknown }>();
/** If the worker breaks, answer everything it still owes on the main thread, so the computer never sits "thinking". */
function failWorker() {
  worker?.terminate();
  worker = null;
  const owed = [...waiting.values()];
  waiting.clear();
  for (const w of owed) setTimeout(() => w.done(w.fallback()));
}
/** The computer's move, worked out off the main thread when the browser allows it. */
function ensureWorker() {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ seq: number; m?: unknown; failed?: boolean }>) => {
        const w = waiting.get(e.data.seq);
        if (!w) return;
        waiting.delete(e.data.seq);
        if (e.data.failed) setTimeout(() => w.done(w.fallback()));
        else w.done(e.data.m);
      };
      worker.onerror = failWorker;
      worker.onmessageerror = failWorker;
    } catch { worker = null; }
  }
}
function ask(msg: Record<string, unknown>, fallback: () => unknown): Promise<unknown> {
  const id = ++seq;
  return new Promise((done) => {
    waiting.set(id, { done, fallback });
    try { worker!.postMessage({ seq: id, ...msg }); } catch { failWorker(); }
  });
}
function think<S, M>(def: GameDef<S, M>, s: S, level: number): Promise<M> {
  ensureWorker();
  if (!worker || !ENGINES[def.id]) return new Promise((res) => setTimeout(() => res(chooseMove(def, s, level)), 60));
  return ask({ id: def.id, s, level }, () => chooseMove(def, s, level)) as Promise<M>;
}

/** Values of every position of a finished game, for the review (side 0's view). */
function assessAll<S>(def: GameDef<S, unknown>, hist: S[]): Promise<number[]> {
  // About six seconds in all, however long the game was.
  const ms = Math.max(25, Math.min(120, Math.round(6000 / hist.length)));
  ensureWorker();
  if (worker && ENGINES[def.id]) return ask({ id: def.id, review: hist, ms }, () => hist.map((h) => assess(def, h, ms))) as Promise<number[]>;
  // No worker: a few positions at a time, so the page stays responsive.
  return new Promise((res) => {
    const out: number[] = [];
    const step = () => {
      const end = Math.min(hist.length, out.length + 4);
      while (out.length < end) out.push(assess(def, hist[out.length], ms));
      if (out.length < hist.length) setTimeout(step); else res(out);
    };
    setTimeout(step);
  });
}

/** A small cup for a win, and a plain flag for a loss or draw. */
const Cup = () => (<span className="rc-mark win"><svg width="28" height="28" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5h12v6a6 6 0 01-12 0zM9 7H5v2a4 4 0 004 4M21 7h4v2a4 4 0 01-4 4M15 17v5M10 25h10" /></svg></span>);
const Flag = () => (<span className="rc-mark"><svg width="28" height="28" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 25V6M8 6h13l-3 4 3 4H8" /></svg></span>);
const NewIcon = () => (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function GamePlayer({ def, level }: { def: GameDef<any, any>; level: number }) {
  if (level < 0 || level > 3) {
    return <main className="screen"><a className="round-btn" href={`#/${def.id}`} aria-label="Back"><Back /></a><p>Pick an opponent from the {def.name} page.</p></main>;
  }
  return <Match key={`${def.id}${level}`} def={def} level={level} />;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Match({ def, level }: { def: GameDef<any, any>; level: number }) {
  type S = unknown; type M = unknown;
  // Restore a game in progress at this level, or start a new one (sides alternate).
  const start = useMemo(() => {
    const rec = gameRecord(getData(), def.id);
    if (rec.current && rec.current.level === level) {
      let s = def.initial();
      const hist = [s];
      for (const m of rec.current.moves) {
        const legal = def.moves(s).find((x: M) => def.same(x, m));
        if (legal === undefined) break;
        s = def.play(s, legal);
        hist.push(s);
      }
      return { you: rec.current.you, hist, moves: rec.current.moves.slice(0, hist.length - 1) };
    }
    const you: Side = rec.lastYou === def.firstSide ? ((1 - def.firstSide) as Side) : def.firstSide;
    return { you, hist: [def.initial()], moves: [] as M[] };
  }, [def, level]);

  const [you, setYou] = useState<Side>(start.you);
  const [hist, setHist] = useState<S[]>(start.hist);
  const [moves, setMoves] = useState<M[]>(start.moves);
  const [thinking, setThinking] = useState(false);
  // Bumped to drop a picked-up piece (right-click or Esc): the board starts afresh.
  const [drop, setDrop] = useState(0);
  const [modal, setModal] = useState<null | 'rules'>(null);
  // A suggested move for you, shown on the board until you play it or go back.
  const [hint, setHint] = useState<{ for: S; m: M | null } | null>(null);
  const lay = playLayout(useViewport(), 24);
  const s = hist[hist.length - 1];
  const over = def.outcome(s);
  useKeepAwake(!over);
  const toMove = def.turn(s);
  const yourTurn = !over && toMove === you;
  const dice = useMemo(() => (def.outcome(s) ? null : def.chance?.(s) ?? null), [s, def]);
  const legal = yourTurn && !thinking && !dice ? def.moves(s) : [];
  const recorded = useRef(false);
  const [tally, setTally] = useState<{ w: number; l: number; d: number } | null>(null);

  useEffect(() => { notePlayed(def.id); }, [def.id]);

  // Save the game as it goes.
  useEffect(() => {
    setGame(def.id, (r) => {
      r.lastYou = you;
      r.current = over ? undefined : { level, you, moves };
    });
  }, [def.id, level, you, moves, over]);

  // Results, once per finished game.
  useEffect(() => {
    if (!over || recorded.current) return;
    recorded.current = true;
    setGame(def.id, (r) => {
      const x = r.results[level] ?? { w: 0, l: 0, d: 0 };
      if (over.winner === -1) x.d++; else if (over.winner === you) x.w++; else x.l++;
      r.results[level] = x;
      r.current = undefined;
    });
    setTally(gameRecord(getData(), def.id).results[level] ?? null);
    if (over.winner === you) { sound.solved(); buzz.win(); } else buzz.end();
  }, [over, def.id, level, you]);

  // The computer rolls its own dice, after a short beat.
  useEffect(() => {
    if (over || toMove === you || !dice) return;
    const t = setTimeout(() => {
      const m = rollDice(dice);
      setHist((h) => [...h, def.play(s, m)]);
      setMoves((ms) => [...ms, m]);
    }, 650);
    return () => clearTimeout(t);
  }, [s, over, toMove, you, def, dice]);

  // The computer's turn.
  useEffect(() => {
    if (over || toMove === you || dice) return;
    setThinking(true);
    let live = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();
    // When the computer moves again straight after its own move (an extra turn, a bonus
    // throw) or just after its throw, wait longer, so you can see what happened first.
    const before = hist.length > 1 ? hist[hist.length - 2] : null;
    const again = before !== null && def.turn(before) !== you;
    const beat = again ? (def.chance?.(before) ? 800 : 1000) : 450;
    think(def, s, level).then((m) => {
      if (!live) return;
      // Never answer instantly: a short beat reads as thinking.
      t = setTimeout(() => {
        if (!live) return;
        setHist((h) => [...h, def.play(s, m)]);
        setMoves((ms) => [...ms, m]);
        setThinking(false);
        sound.place();
        buzz.theirs();
      }, Math.max(0, beat - (Date.now() - started)));
    });
    // If the position changes under it (a new game), stop showing the computer as thinking.
    return () => { live = false; clearTimeout(t); setThinking(false); };
  }, [s, over, toMove, you, def, level, dice]);

  const roll = () => {
    if (!yourTurn || !dice) return;
    haptic();
    const m = rollDice(dice);
    setHist((h) => [...h, def.play(s, m)]);
    setMoves((ms) => [...ms, m]);
  };
  // Any change of position ends a hint.
  useEffect(() => { setHint(null); }, [s]);
  const canHint = yourTurn && !thinking && !dice && legal.length > 0;
  const askHint = () => {
    if (!canHint) return;
    if (hint) { setHint(null); return; }
    const at = s;
    setHint({ for: at, m: null });
    // Thinks as the Master does: a strong move, worked out in a second or two.
    think(def, at, 2).then((m) => setHint((h) => (h && h.for === at ? { for: at, m } : h)));
  };
  const hintShown = hint && hint.for === s && hint.m !== null ? hint.m : null;
  const onMove = (m: M) => {
    if (!yourTurn) return;
    haptic();
    sound.place();
    setHist((h) => [...h, def.play(s, m)]);
    setMoves((ms) => [...ms, m]);
  };
  const undo = () => {
    // Back to the last position where it was your turn, before your move.
    let k = hist.length - 1;
    // A roll can't be taken back, so stop after it, never before it.
    const mine = (h: S) => def.turn(h) === you && !def.chance?.(h);
    do { k--; } while (k > 0 && !mine(hist[k]));
    if (k < 0 || !mine(hist[k])) return;
    setHist(hist.slice(0, k + 1));
    setMoves(moves.slice(0, k));
  };
  useShortcuts({
    undo: () => { if (canUndo && !modal) undo(); },
    escape: () => { if (modal) setModal(null); else setDrop((x) => x + 1); },
    help: () => setModal('rules'),
    hint: () => { if (!modal) askHint(); },
    roll: () => { if (!modal) roll(); },
  });
  const canUndo = !thinking && hist.slice(0, -1).some((h) => def.turn(h) === you && !def.chance?.(h)) && !over;
  const newGame = () => {
    recorded.current = false;
    const nextYou = (1 - you) as Side;
    setGame(def.id, (r) => { r.current = undefined; r.lastYou = nextYou; });
    setYou(nextYou);
    setHist([def.initial()]);
    setMoves([]);
    setReview(null);
  };

  // Review after the game: step through every position, with where it turned.
  const [review, setReview] = useState<{ k: number } | null>(null);
  const [vals, setVals] = useState<number[] | null>(null);
  const reviewToken = useRef(0);
  const startReview = () => {
    const t = ++reviewToken.current;
    setReview({ k: hist.length - 1 });
    setVals(null);
    assessAll(def, hist).then((v) => { if (reviewToken.current === t) setVals(v); });
  };
  const N = hist.length - 1;
  const go = (k: number) => setReview({ k: Math.max(0, Math.min(N, k)) });
  useEffect(() => {
    if (!review) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(review.k - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(review.k + 1); }
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(N);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });
  // With a hint showing, the board shows the position after the suggested move, marked as a last move.
  const shown = review ? hist[review.k] : hintShown !== null ? def.play(s, hintShown) : s;
  const k = review ? review.k : hist.length - 1;
  // The position the last real move came from: throws of the dice are stepped over.
  let pj = k - 1;
  while (pj >= 0 && def.chance?.(hist[pj])) pj--;
  const last = hintShown !== null ? hintShown : k ? moves[k - 1] : null;
  const prev = hintShown !== null ? s : pj >= 0 ? hist[pj] : null;
  const prevMove = hintShown !== null ? hintShown : pj >= 0 ? moves[pj] : null;
  const st = def.status?.(shown, you);
  const Board = def.Board;
  const Sw = def.Swatch;
  const avail = lay.width;
  const rec = tally ?? gameRecord(getData(), def.id).results[level] ?? { w: 0, l: 0, d: 0 };
  const yourMoves = hist.slice(0, -1).filter((h) => def.turn(h) === you && !def.chance?.(h)).length;

  const player = (side: Side, label: string, active: boolean, extra?: string) => (
    <div className={`gp-player${active ? ' on' : ''}`}>
      <div className="who"><Sw side={side} size={22} /><b>{label}</b></div>
      {extra && <div className="muted num" style={{ fontSize: 13 }}>{extra}</div>}
      {side === you
        ? <span className={`gp-turn${active ? '' : ' off'}`}>Your move</span>
        : <span className={`gp-turn think${active ? '' : ' off'}`} aria-label="Thinking">Thinking <i /><i /><i /></span>}
    </div>
  );

  // On a phone the tools sit just under the header and stay there after the game ends, so the
  // board never moves; on a wide screen they sit beside the board until the result replaces them.
  const tools = (
    <div className="toolbar">
      <button className="tool" onClick={undo} disabled={!!over || !canUndo}><Undo />Undo</button>
      <button className="tool" onClick={askHint} disabled={!canHint} aria-pressed={!!hint}><Bulb />{hint && !hintShown ? 'Thinking…' : 'Hint'}</button>
      <button className="tool" onClick={newGame}><NewIcon />New game</button>
      <button className="tool" onClick={() => setModal('rules')}><Help />Rules</button>
    </div>
  );

  return (
    <main className={`screen play${lay.wide ? ' wide' : ''}`} style={{ gap: 12, minHeight: '100dvh', ['--accent' as string]: def.theme.accent, ['--accent-tint' as string]: def.theme.tint, ['--accent-ink' as string]: def.theme.ink }}>
      <PlayHeader back={`#/${def.id}`} backLabel={`Back to ${def.name}`} name={def.name}
        level={<span style={{ color: LEVEL_COLOURS[level] }}>{LEVELS[level].name}</span>}
        right={<button className="round-btn" aria-label="Rules" onClick={() => setModal('rules')}><Help /></button>} />
      {!lay.wide && tools}

      <div className="play-side top">
      <div className="gp-players">
        {player(you, `You · ${def.sides[you]}`, !over && toMove === you, st?.you)}
        {player((1 - you) as Side, `Opponent · ${def.sides[1 - you]}`, !over && toMove !== you, st?.them)}
      </div>
      </div>
      <div className={`board-wrap gp-board${over ? " over" : ""}`} style={{ flexDirection: 'column', marginInline: -4 }}
        // Right-click puts down a picked-up piece instead of acting on the board.
        onPointerDownCapture={(ev) => { if (ev.button === 2) { ev.stopPropagation(); ev.preventDefault(); setDrop((x) => x + 1); } }}
        onMouseDownCapture={(ev) => { if (ev.button === 2) ev.stopPropagation(); }}
        onClickCapture={(ev) => { if (ev.button === 2) ev.stopPropagation(); }}
        onContextMenu={(ev) => ev.preventDefault()}>
        <BigCtx.Provider value={lay.big}>
          <Board key={drop} s={shown} moves={review || hintShown !== null ? [] : legal} onMove={review ? () => {} : onMove} last={last} prev={prev} prevMove={prevMove} you={you} width={avail} roll={!review && yourTurn && dice ? roll : undefined} />
        </BigCtx.Provider>
      </div>
      <div className="play-side">

      {hintShown !== null && !over && (
        <section className="gp-hint" role="status">
          <p><b>A good move here</b>, shown on the board.</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }} onClick={() => setHint(null)}>Back</button>
            <button className="big-btn" style={{ background: def.theme.accent, color: '#fff', flex: 1.3 }} onClick={() => { const m = hintShown; setHint(null); onMove(m); }}>Play it</button>
          </div>
        </section>
      )}
      {over && review ? (
        <ReviewPanel def={def} hist={hist} vals={vals} k={review.k} go={go} you={you} winner={over.winner} onDone={() => setReview(null)} />
      ) : over ? (
        <section className="gp-result result-card" role="status" style={{ ['--rc-accent' as string]: def.theme.accent, ['--rc-tint' as string]: def.theme.tint }}>
          <div className="rc-top">
            <div>
              <h2>{over.winner === -1 ? 'A draw' : over.winner === you ? 'You won' : `${LEVELS[level].name} won`}</h2>
              <div className="muted" style={{ fontSize: 15, marginTop: 2 }}>{over.reason}</div>
            </div>
            {over.winner === you ? <Cup /> : <Flag />}
          </div>
          <div className="rc-stats">
            <div><b className="num">{yourMoves}</b><span>{yourMoves === 1 ? 'Move' : 'Moves'}</span></div>
            <div><b className="num">{rec.w}–{rec.l}{rec.d ? `–${rec.d}` : ''}</b><span>vs {LEVELS[level].name}</span></div>
          </div>
          <button className="rc-review" onClick={startReview}>Review the game</button>
          <div style={{ display: 'flex', gap: 10 }}>
            <a className="big-btn" href={`#/${def.id}`} style={{ background: 'var(--sunk)', fontWeight: 500 }}><span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}><Arrow /></span>Games</a>
            <button className="big-btn" style={{ background: def.theme.accent, color: '#fff', flex: 1.3 }} onClick={newGame}><NewIcon />Play again</button>
          </div>
        </section>
      ) : lay.wide ? tools : null}
      </div>
      {modal === 'rules' && <GameHowTo def={def} onClose={() => setModal(null)} />}
    </main>
  );
}

/**
 * After a game: step through it and see where it turned. The chart is the
 * computer's view of who was ahead after each move, from your side (above
 * the line is good for you); the turning point is the move that swung it most
 * against the side that lost.
 */
function ReviewPanel<S>({ def, hist, vals, k, go, you, winner, onDone }: {
  def: GameDef<S, unknown>; hist: S[]; vals: number[] | null; k: number; go: (k: number) => void; you: Side; winner: number; onDone: () => void;
}) {
  const N = hist.length - 1;
  // Move numbers leave out rolls of the dice.
  const ply: number[] = [0];
  for (let i = 0; i < N; i++) ply.push(ply[i] + (def.chance?.(hist[i]) ? 0 : 1));
  const sw = vals ? swings(def, hist, vals) : null;
  let turn: { i: number; mover: Side; loss: number } | null = null;
  if (sw) {
    const pool = sw.out.filter((x) => (winner === -1 ? true : x.mover !== winner));
    for (const x of pool) if (x.loss > 0.08 && (!turn || x.loss > turn.loss)) turn = x;
  }
  const W = 300, H = 64, mid = H / 2;
  const X = (i: number) => (N ? (i / N) * W : 0);
  const Y = (v: number) => mid - v * (mid - 4) * (you === 0 ? 1 : -1);
  const line = sw ? sw.pts.map(([i, v]) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ') : '';
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    go(Math.round(((e.clientX - r.left) / r.width) * N));
  };
  const who = (m: Side) => (m === you ? 'your' : 'its');
  const moverAt = k > 0 ? (def.chance?.(hist[k - 1]) ? null : def.turn(hist[k - 1])) : undefined;
  const caption = k === 0 ? 'Start' : moverAt === null ? 'Roll of the dice' : moverAt === you ? 'Your move' : 'Its move';
  return (
    <section className="gp-result result-card gp-review" aria-label="Game review">
      <div className="rv-top">
        <b className="num">Move {ply[k]} of {ply[N]}</b>
        <span className="muted">{caption}{turn && k === turn.i + 1 ? ' · the turning point' : ''}</span>
      </div>
      <svg className="rv-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerDown={pick} role="img"
        aria-label={sw ? 'Who was ahead after each move' : 'Working out who was ahead'}>
        <rect x="0" y="0" width={W} height={mid} fill="color-mix(in srgb, var(--accent) 9%, transparent)" />
        <line x1="0" x2={W} y1={mid} y2={mid} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {sw && <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
        {turn && <line x1={X(turn.i + 1)} x2={X(turn.i + 1)} y1="0" y2={H} stroke="var(--error)" strokeWidth="1.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
        <line x1={X(k)} x2={X(k)} y1="0" y2={H} stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="rv-note muted">
        {!sw ? 'Working out who was ahead after each move…'
          : turn ? <>The game turned on <button className="rv-link" onClick={() => go(turn!.i + 1)}>{who(turn.mover)} move {ply[turn.i + 1]}</button>. Above the line, you were ahead.</>
            : 'No single move decided it. Above the line, you were ahead.'}
      </p>
      <div className="rv-nav">
        <button className="round-btn" aria-label="First position" onClick={() => go(0)} disabled={k === 0}><Skip back /></button>
        <button className="round-btn" aria-label="Previous move" onClick={() => go(k - 1)} disabled={k === 0}><Step back /></button>
        <button className="round-btn" aria-label="Next move" onClick={() => go(k + 1)} disabled={k === N}><Step /></button>
        <button className="round-btn" aria-label="Last position" onClick={() => go(N)} disabled={k === N}><Skip /></button>
        <button className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500, flex: 1 }} onClick={onDone}>Done</button>
      </div>
    </section>
  );
}

const Step = ({ back }: { back?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}><path d="M7 4l6 6-6 6" /></svg>
);
const Skip = ({ back }: { back?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}><path d="M5 4l6 6-6 6M15 4v12" /></svg>
);
