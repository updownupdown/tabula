import { GameDemo } from '../app/Demo';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Back, Help, Undo } from '../app/icons';
import { Modal } from '../app/Settings';
import { haptic, sound } from '../app/sound';
import { gameRecord, getData, setGame } from '../app/store';
import { LEVEL_COLOURS } from '../app/GameHome';
import { chooseMove, GameDef, LEVELS, rollDice, Side } from './kit';
import { ENGINES } from './engines';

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
        if (!legal) break;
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
    return () => { live = false; clearTimeout(t); };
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
  const nextLevel = level < 3 ? level + 1 : null;

  const player = (side: Side, label: string, active: boolean, extra?: string) => (
    <div className={`gp-player${active ? ' on' : ''}`}>
      <Sw side={side} size={22} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 15 }}>{label}</div>
        {extra && <div className="muted num" style={{ fontSize: 13 }}>{extra}</div>}
      </div>
      {active && (side === you ? <span className="gp-turn">Your move</span> : <span className="gp-turn think" aria-label="Thinking">Thinking <i /><i /><i /></span>)}
    </div>
  );

  return (
    <main className="screen" style={{ gap: 12, minHeight: '100dvh', ['--accent' as string]: def.theme.accent, ['--accent-tint' as string]: def.theme.tint, ['--accent-ink' as string]: def.theme.ink }}>
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a className="round-btn" href={`#/${def.id}`} aria-label={`Back to ${def.name}`}><Back /></a>
        <div style={{ textAlign: 'center' }}>
          <div className="muted" style={{ fontSize: 13, fontWeight: 500 }}>{def.name}</div>
          <div style={{ fontSize: 20, fontWeight: 600, marginTop: -1, color: LEVEL_COLOURS[level] }}>vs {LEVELS[level].name}</div>
        </div>
        <button className="round-btn" aria-label="Rules" onClick={() => setModal('rules')}><Help /></button>
      </nav>

      {player((1 - you) as Side, `${LEVELS[level].name} · ${def.sides[1 - you]}`, !over && toMove !== you, st?.them)}
      <div className="board-wrap" style={{ flexDirection: 'column', marginInline: -4 }}>
        <Board s={s} moves={legal} onMove={onMove} last={last} you={you} width={avail} roll={yourTurn && dice ? roll : undefined} />
      </div>
      {player(you, `You · ${def.sides[you]}`, !over && toMove === you, st?.you)}

      {over ? (
        <section className="gp-result" role="status">
          <div style={{ fontSize: 22, fontWeight: 600 }}>{over.winner === -1 ? 'A draw' : over.winner === you ? 'You won' : `${LEVELS[level].name} won`}</div>
          <div className="muted" style={{ fontSize: 14 }}>{over.reason}</div>
          <div style={{ display: 'flex', gap: 10, width: '100%', marginTop: 8 }}>
            <button className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }} onClick={newGame}>Play again</button>
            {over.winner === you && nextLevel !== null
              ? <a className="big-btn" href={`#/${def.id}/${nextLevel + 1}`} style={{ background: def.theme.accent, color: '#fff', flex: 1.3 }}>Try {LEVELS[nextLevel].name}</a>
              : <a className="big-btn" href={`#/${def.id}`} style={{ background: def.theme.accent, color: '#fff', flex: 1.3 }}>Done</a>}
          </div>
        </section>
      ) : (
        <div className="toolbar">
          <button className="tool" onClick={undo} disabled={!canUndo}><Undo />Undo</button>
          <button className="tool" onClick={newGame}><NewIcon />New game</button>
          <button className="tool" onClick={() => setModal('rules')}><Help />Rules</button>
        </div>
      )}
      {modal === 'rules' && <Modal onClose={() => setModal(null)} title={`How to play ${def.name}`}><GameDemo def={def} /><def.Rules /></Modal>}
    </main>
  );
}
