import { PlayHeader } from '../app/PlayHeader';
import { GameDemo } from '../app/Demo';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Arrow, Back, Help, Undo } from '../app/icons';
import { Modal } from '../app/Settings';
import { haptic, sound } from '../app/sound';
import { gameRecord, getData, setGame } from '../app/store';
import { LEVEL_COLOURS } from '../app/GameHome';
import { chooseMove, GameDef, LEVELS, rollDice, Side } from './kit';
import { ENGINES } from './engines';
import { useShortcuts } from '../app/keys';
import { ComputerTips } from '../app/ComputerTips';

let worker: Worker | null | undefined;
let seq = 0;
const waiting = new Map<number, (m: unknown) => void>();
/** The computer's move, worked out off the main thread when the browser allows it. */
function think<S, M>(def: GameDef<S, M>, s: S, level: number): Promise<M> {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ seq: number; m: unknown }>) => { waiting.get(e.data.seq)?.(e.data.m); waiting.delete(e.data.seq); };
      worker.onerror = () => { worker = null; };
    } catch { worker = null; }
  }
  if (!worker || !ENGINES[def.id]) return new Promise((res) => setTimeout(() => res(chooseMove(def, s, level)), 60));
  const id = ++seq;
  return new Promise((res) => {
    waiting.set(id, res as (m: unknown) => void);
    worker!.postMessage({ seq: id, id: def.id, s, level });
  });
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
  const [modal, setModal] = useState<null | 'rules'>(null);
  const width = useWidth();
  const s = hist[hist.length - 1];
  const over = def.outcome(s);
  const toMove = def.turn(s);
  const yourTurn = !over && toMove === you;
  const dice = useMemo(() => (def.outcome(s) ? null : def.chance?.(s) ?? null), [s, def]);
  const legal = yourTurn && !thinking && !dice ? def.moves(s) : [];
  const recorded = useRef(false);
  const [tally, setTally] = useState<{ w: number; l: number; d: number } | null>(null);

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
    if (over.winner === you) { sound.solved(); haptic(20); }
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
    think(def, s, level).then((m) => {
      if (!live) return;
      // Never answer instantly: a short beat reads as thinking.
      t = setTimeout(() => {
        if (!live) return;
        setHist((h) => [...h, def.play(s, m)]);
        setMoves((ms) => [...ms, m]);
        setThinking(false);
        sound.place();
      }, Math.max(0, 450 - (Date.now() - started)));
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
    escape: () => setModal(null),
    help: () => setModal('rules'),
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
  };

  const last = moves.length ? moves[moves.length - 1] : null;
  const st = def.status?.(s, you);
  const Board = def.Board;
  const Sw = def.Swatch;
  const avail = Math.min(width, 480) - 24;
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

  return (
    <main className="screen" style={{ gap: 12, minHeight: '100dvh', ['--accent' as string]: def.theme.accent, ['--accent-tint' as string]: def.theme.tint, ['--accent-ink' as string]: def.theme.ink }}>
      <PlayHeader back={`#/${def.id}`} backLabel={`Back to ${def.name}`} name={def.name}
        title={<span style={{ color: LEVEL_COLOURS[level] }}>{LEVELS[level].name}</span>}
        right={<button className="round-btn" aria-label="Rules" onClick={() => setModal('rules')}><Help /></button>} />

      <div className="gp-players">
        {player(you, `You · ${def.sides[you]}`, !over && toMove === you, st?.you)}
        {player((1 - you) as Side, `Opponent · ${def.sides[1 - you]}`, !over && toMove !== you, st?.them)}
      </div>
      <div className={`board-wrap gp-board${over ? " over" : ""}`} style={{ flexDirection: 'column', marginInline: -4 }}>
        <Board s={s} moves={legal} onMove={onMove} last={last} you={you} width={avail} roll={yourTurn && dice ? roll : undefined} />
      </div>

      {over ? (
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
          <div style={{ display: 'flex', gap: 10 }}>
            <a className="big-btn" href={`#/${def.id}`} style={{ background: 'var(--sunk)', fontWeight: 500 }}><span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}><Arrow /></span>Games</a>
            <button className="big-btn" style={{ background: def.theme.accent, color: '#fff', flex: 1.3 }} onClick={newGame}><NewIcon />Play again</button>
          </div>
        </section>
      ) : (
        <div className="toolbar">
          <button className="tool" onClick={undo} disabled={!canUndo}><Undo />Undo</button>
          <button className="tool" onClick={newGame}><NewIcon />New game</button>
          <button className="tool" onClick={() => setModal('rules')}><Help />Rules</button>
        </div>
      )}
      {modal === 'rules' && <Modal onClose={() => setModal(null)} title={`How to play ${def.name}`}><GameDemo def={def} /><def.Rules /><ComputerTips kind="game" /></Modal>}
    </main>
  );
}
