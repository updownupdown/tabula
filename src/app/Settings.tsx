import { ReactNode, useEffect, useState } from 'react';
import { applyUpdate, checkForUpdate } from './pwa';
import { Close } from './icons';
import { optsFor, type PuzzleDef } from '../puzzles/kit';
import { applyTheme, Settings, update, useData } from './store';

/** Full-screen modal with a margin all round; a close button, Escape, or a tap outside closes it. */
export function Modal({ onClose, children, title }: { onClose: () => void; children: ReactNode; title: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="modal-layer" onClick={onClose}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="round-btn" aria-label="Close" onClick={onClose}><Close /></button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

function Toggle({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)}
      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 0', border: 0, background: 'transparent', textAlign: 'left' }}>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontSize: 18, fontWeight: 500 }}>{label}</span>
        {sub && <span className="muted" style={{ display: 'block', fontSize: 15, marginTop: 2, lineHeight: 1.35 }}>{sub}</span>}
      </span>
      <span className={`switch${on ? ' on' : ''}`}><span /></span>
    </button>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section style={{ marginTop: 14 }}>
    <h3 className="muted" style={{ fontSize: 13, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', padding: '0 4px 8px' }}>{title}</h3>
    <div className="set-card">{children}</div>
  </section>
);

/** App settings; inside a game, that game's own settings appear first, labelled with its name. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function SettingsModal({ onClose, game, puzzle }: { onClose: () => void; game?: 'tents'; puzzle?: PuzzleDef<any, any> }) {
  const data = useData();
  const { settings } = data;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => update((d) => { d.settings[k] = v; });
  return (
    <Modal onClose={onClose} title="Settings">
      {game === 'tents' && (
        <Group title="Tents settings">
          <Toggle label="Fade finished clues" sub="Grey out a row or column number once its count is met." on={settings.showClueState} onChange={(v) => set('showClueState', v)} />
        </Group>
      )}
      {puzzle && puzzle.options && puzzle.options.length > 0 && (
        <Group title={`${puzzle.name} settings`}>
          {puzzle.options.map((o) => {
            const on = optsFor(puzzle, data.puzzleOpts?.[puzzle.id])[o.key];
            return <Toggle key={o.key} label={o.label} sub={o.sub} on={on} onChange={(v) => update((d) => { d.puzzleOpts = { ...d.puzzleOpts, [puzzle.id]: { ...d.puzzleOpts?.[puzzle.id], [o.key]: v } }; })} />;
          })}
        </Group>
      )}
      <Group title={game || puzzle ? 'All games' : 'General'}>
        <div style={{ padding: '14px 0 8px', fontSize: 18, fontWeight: 500 }}>Appearance</div>
        <div className="seg">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <button key={t} aria-pressed={settings.theme === t} onClick={() => { set('theme', t); applyTheme(t); }}>
              {t === 'system' ? 'Automatic' : t === 'light' ? 'Light' : 'Night'}
            </button>
          ))}
        </div>
        <Toggle label="Sound" sub="Soft taps and a gentle chord when you finish." on={settings.sound} onChange={(v) => set('sound', v)} />
        <Toggle label="Show timer" sub="A clock while you play, and your time when you finish." on={settings.showTimer !== false} onChange={(v) => set('showTimer', v)} />
      </Group>
      <AppVersion />
      <p className="muted" style={{ fontSize: 15, marginTop: 14, paddingInline: 4 }}>Progress is saved on this device.</p>
    </Modal>
  );
}

function AppVersion() {
  const [state, setState] = useState<'idle' | 'checking' | 'ready' | 'current' | 'offline' | 'unavailable'>('idle');
  const check = async () => {
    setState('checking');
    setState(await checkForUpdate());
  };
  const note = { idle: '', checking: 'Checking…', current: 'You have the latest build.', offline: 'Could not reach the server.', unavailable: 'Updates are not available in this browser view.', ready: 'A newer build is ready.' }[state];
  const built = new Date(__BUILT_AT__);
  return (
    <Group title="App">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 18, fontWeight: 500 }} className="num">Build {__BUILD__}{__COMMIT__ && <span className="muted" style={{ fontWeight: 400 }}> · {__COMMIT__}</span>}</div>
          <div className="muted num" style={{ fontSize: 15, marginTop: 2 }}>{note || `Built ${built.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${built.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`}</div>
        </div>
        {state === 'ready'
          ? <button className="pill-btn" style={{ background: 'var(--ink)', color: 'var(--paper)' }} onClick={applyUpdate}>Reload</button>
          : <button className="pill-btn" onClick={check} disabled={state === 'checking'}>Check for update</button>}
      </div>
    </Group>
  );
}

/** A small centred question with two answers. Tapping outside or Escape cancels. */
export function Confirm({ title, body, yes, onYes, onClose }: { title: string; body: string; yes: string; onYes: () => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-layer" onClick={onClose} style={{ alignItems: 'center' }}>
      <section className="confirm" role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ fontSize: 22, fontWeight: 600 }}>{title}</h2>
        <p className="muted" style={{ fontSize: 16, lineHeight: 1.45, marginTop: 6 }}>{body}</p>
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button className="big-btn" style={{ background: 'var(--sunk)', fontWeight: 500 }} onClick={onClose} autoFocus>Cancel</button>
          <button className="big-btn" style={{ background: 'var(--error)', color: '#fff' }} onClick={() => { onYes(); onClose(); }}>{yes}</button>
        </div>
      </section>
    </div>
  );
}
