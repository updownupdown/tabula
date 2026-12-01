import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GRADE_NAMES } from '../packs/types';
import { Arrow, Back, Bulb, Check, Help, Redo, Sliders, Undo } from '../app/icons';
import { getData, record, setRecord, update, useData } from '../app/store';
import { Modal, SettingsModal } from '../app/Settings';
import { haptic, sound } from '../app/sound';
import { cloneSt, dec, Deduction, enc, Marks, optsFor, PuzzleDef, sameSt, St } from './kit';

export const MASTERY = 3;

type Hint =
  | { kind: 'mistake'; cells: number[]; stage: number }
  | { kind: 'step'; d: Deduction; stage: number }
  | { kind: 'none'; stage: number };

export function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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


// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PuzzlePlayer({ def, n }: { def: PuzzleDef<any, any>; n: number }) {
  const e = def.pack.puzzles[n - 1];
  if (!e) {
    return (
      <main className="screen">
        <a className="round-btn" href={`#/${def.id}`} aria-label="Back"><Back /></a>
        <p>There is no {def.name} No. {n} yet.</p>
      </main>
    );
  }
  return <Game key={`${def.id}${n}`} def={def} n={n} />;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Game({ def, n }: { def: PuzzleDef<any, any>; n: number }) {
  const e = def.pack.puzzles[n - 1];
  const p = useMemo(() => def.load(e), [def, e]);
  const sol = useMemo(() => Uint8Array.from(e.sol), [e]);
  const data = useData();
  const opts = optsFor(def, data.puzzleOpts?.[def.id]);
  const rec0 = useMemo(() => record(getData(), def.id, n), [def.id, n]);
  const fresh = useMemo(() => def.empty(p), [def, p]);

  const [st, setSt] = useState<St>(() => (rec0.board && !rec0.solved && dec(rec0.board, fresh.v.length, !!fresh.notes)) || cloneSt(fresh));
  const [prev, setPreview] = useState<St | null>(null);
  const [past, setPast] = useState<St[]>([]);
  const [future, setFuture] = useState<St[]>([]);
  const [elapsed, setElapsed] = useState(rec0.solved ? 0 : rec0.elapsed);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState<Hint | null>(null);
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [modal, setModal] = useState<null | 'rules' | 'settings'>(null);
  const [newTechs, setNewTechs] = useState<string[]>([]);
  const hintsRef = useRef(rec0.solved ? 0 : rec0.hints);
  const mistakesRef = useRef(rec0.solved ? 0 : rec0.mistakes);
  const shown = prev ?? st;

  useEffect(() => { update((d) => { d.lastPlayed = { type: def.id, n }; }); }, [def.id, n]);

  useEffect(() => {
    if (solved) return;
    const id = setInterval(() => { if (document.visibilityState === 'visible') setElapsed((x) => x + 1000); }, 1000);
    return () => clearInterval(id);
  }, [solved]);

  useEffect(() => {
    if (solved) return;
    const t = setTimeout(() => {
      setRecord(def.id, n, (r) => {
        r.board = enc(st);
        r.elapsed = elapsed;
        r.hints = hintsRef.current;
        r.mistakes = mistakesRef.current;
      });
    }, 300);
    return () => clearTimeout(t);
  }, [st, elapsed, n, solved, def.id]);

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
    haptic(20);
    setRecord(def.id, n, (r) => {
      r.solved = true;
      r.board = undefined;
      r.elapsed = 0;
      r.bestMs = r.bestMs ? Math.min(r.bestMs, elapsed) : elapsed;
      r.clean = (r.clean ?? false) || (hintsRef.current === 0 && mistakesRef.current === 0);
      r.hints = hintsRef.current;
      r.mistakes = mistakesRef.current;
    });
  }, [def, p, sol, n, elapsed]);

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
    if (!byHint) credit(st, next);
    if (def.solved(p, next, sol)) finish(next);
  }, [st, def, p, sol, credit, finish]);

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [st, ...f]);
    setSt(past[past.length - 1]);
    setPast((h) => h.slice(0, -1));
    setWrong(new Set());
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
    setRecord(def.id, n, (r) => { r.hints = hintsRef.current; });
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

  const width = useWidth();
  const marks: Marks = { hl: new Set(), focus: new Set(), wrong };
  if (hint?.kind === 'mistake') hint.cells.forEach((i) => marks.hl.add(i));
  if (hint?.kind === 'step') {
    hint.d.set.forEach((s) => marks.hl.add(s.i));
    if (hint.stage >= 1) hint.d.focus.forEach((i) => marks.focus.add(i));
  }
  const Board = def.Board;
  const avail = Math.min(width, 480) - 32;

  if (solved) return <Solved def={def} n={n} elapsed={elapsed} st={st} p={p} newTechs={newTechs} width={avail} opts={opts} />;

  return (
    <main className="screen" style={{ gap: 14, minHeight: '100dvh', ['--accent' as string]: def.theme.accent, ['--accent-tint' as string]: def.theme.tint, ['--accent-ink' as string]: def.theme.ink }}>
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a className="round-btn" href={`#/${def.id}`} aria-label={`Back to ${def.name}`}><Back /></a>
        <div style={{ textAlign: 'center' }}>
          <div className="muted" style={{ fontSize: 13, fontWeight: 500 }}>{def.name}</div>
          <div style={{ fontSize: 22, fontWeight: 300, marginTop: -2 }}>No. <span style={{ fontWeight: 600 }} className="num">{n}</span></div>
        </div>
        <button className="round-btn" aria-label="Settings" onClick={() => setModal('settings')}><Sliders /></button>
      </nav>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, alignItems: 'center' }}>
        <span className="chip" style={{ background: def.theme.tint, color: def.theme.ink }}>{GRADE_NAMES[e.grade]}</span>
        <span className="num muted" style={{ fontSize: 13 }}>{fmt(elapsed)}</span>
        <span className="muted" style={{ fontSize: 13 }}>·</span>
        <span className="num muted" style={{ fontSize: 13 }}>{def.sizeLabel(p)}</span>
      </div>

      <div className="board-wrap" style={{ flexDirection: 'column' }}>
        <Board p={p} st={shown} commit={commit} preview={setPreview} marks={marks} width={avail} readOnly={!!hint} opts={opts} />
      </div>

      {toast && <div role="status" className="toast">{toast}</div>}

      {!hint && (
        <>
          <p className="muted" style={{ textAlign: 'center', fontSize: 13 }}>{def.howTo}</p>
          <div className="toolbar">
            <button className="tool" onClick={undo} disabled={!past.length}><Undo />Undo</button>
            <button className="tool" onClick={redo} disabled={!future.length}><Redo />Redo</button>
            <button className="tool" onClick={openHint}><Bulb />Hint</button>
            <button className="tool" onClick={check}><Check />Check</button>
            <button className="tool" onClick={() => setModal('rules')}><Help />Rules</button>
          </div>
        </>
      )}

      {hint && <HintPanel def={def} hint={hint} setStage={(s) => setHint({ ...hint, stage: s })} onApply={applyHint} onClose={() => setHint(null)} />}
      {modal === 'rules' && <Modal onClose={() => setModal(null)} title={`How to play ${def.name}`}><def.Rules /></Modal>}
      {modal === 'settings' && <SettingsModal onClose={() => setModal(null)} puzzle={def} />}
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Solved({ def, n, elapsed, st, p, newTechs, width, opts }: { def: PuzzleDef<any, any>; n: number; elapsed: number; st: St; p: any; newTechs: string[]; width: number; opts: Record<string, boolean> }) {
  const r = record(getData(), def.id, n);
  const next = n < def.pack.puzzles.length ? n + 1 : null;
  const used = getData().techniques[def.id] ?? {};
  const masteredCount = Object.values(used).filter((v) => v >= MASTERY).length;
  const Board = def.Board;
  const noop = () => {};
  return (
    <main className="screen" style={{ background: def.theme.tint, maxWidth: 'none', alignItems: 'center' }}>
      <div style={{ width: '100%', maxWidth: 448, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, flex: 1 }}>
        <div style={{ marginTop: 12, animation: 'pop 380ms cubic-bezier(.3,1.4,.5,1)', display: 'flex', justifyContent: 'center' }}>
          <Board p={p} st={st} commit={noop} preview={noop} marks={{ hl: new Set(), focus: new Set(), wrong: new Set() }} width={Math.min(width, 320)} readOnly opts={opts} />
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 15, color: def.theme.ink, fontWeight: 500 }}>{def.name} · No. {n}</div>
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, background: def.theme.tint }}>
              <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="16" fill={def.theme.accent} /><path d="M10 17.5l4.5 4.5L24 12.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{newTechs.length ? `Mastered: ${newTechs.join(', ')}` : 'Clean solve'}</div>
                <div style={{ fontSize: 13, color: def.theme.ink }}>{newTechs.length ? `${masteredCount} of ${def.techniques.length} ${def.name} techniques mastered` : 'No hints, no mistakes'}</div>
              </div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <a href={`#/${def.id}`} className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }}>All puzzles</a>
            {next && <a href={`#/${def.id}/${next}`} className="big-btn" style={{ background: def.theme.accent, color: '#fff', flex: 1.4 }}>Next: No. {next} <Arrow /></a>}
          </div>
        </section>
      </div>
    </main>
  );
}
