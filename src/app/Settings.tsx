import { ReactNode, useEffect, useRef, useState } from 'react';
import { applyUpdate, checkForUpdate } from './pwa';
import { Close } from './icons';
import { optsFor, type PuzzleDef } from '../puzzles/kit';
import { applyTheme, backupText, readBackup, restore, Settings, update, useData, type Data } from './store';

/** Full-screen modal with a margin all round; a close button, Escape, or a tap outside closes it. */
export function Modal({ onClose, children, title, heading, className }: { onClose: () => void; children: ReactNode; title: string; heading?: ReactNode; className?: string }) {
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
      <section className={className ? `modal ${className}` : 'modal'} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>{heading ?? title}</h2>
          <button className="modal-x" aria-label="Close" onClick={onClose}><Close size={28} /></button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

export function Toggle({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)}
      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '16px 0', border: 0, background: 'transparent', textAlign: 'left' }}>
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

/** One puzzle's own settings, shown on its home page above the progress. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PuzzleSettings({ puzzle }: { puzzle: PuzzleDef<any, any> }) {
  const data = useData();
  if (!puzzle.options?.length) return null;
  return (
    <section className="gh-settings set-card" aria-label={`${puzzle.name} settings`}>
      {puzzle.options.map((o) => {
        const on = optsFor(puzzle, data.puzzleOpts?.[puzzle.id])[o.key];
        return <Toggle key={o.key} label={o.label} sub={o.sub} on={on} onChange={(v) => update((d) => { d.puzzleOpts = { ...d.puzzleOpts, [puzzle.id]: { ...d.puzzleOpts?.[puzzle.id], [o.key]: v } }; })} />;
      })}
    </section>
  );
}

/** App settings, opened from the home screens only. */
export function SettingsModal({ onClose }: { onClose: () => void }) {
  const data = useData();
  const { settings } = data;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => update((d) => { d.settings[k] = v; });
  return (
    <Modal onClose={onClose} title="Settings">
      <Group title="General">
        <div style={{ padding: '14px 0 8px', fontSize: 18, fontWeight: 500 }}>Appearance</div>
        <div className="seg">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <button key={t} aria-pressed={settings.theme === t} onClick={() => { set('theme', t); applyTheme(t); }}>
              {t === 'system' ? 'Automatic' : t === 'light' ? 'Light' : 'Night'}
            </button>
          ))}
        </div>
        <Toggle label="Sound" sub="Soft taps and a gentle chord when you finish." on={settings.sound} onChange={(v) => set('sound', v)} />
        {canVibrate && <Toggle label="Haptics" sub="A light buzz when you place, finish or win." on={settings.haptics !== false} onChange={(v) => set('haptics', v)} />}
        <Toggle label="Show timer" sub="A clock while you play, and your time when you finish." on={settings.showTimer !== false} onChange={(v) => set('showTimer', v)} />
        <Toggle label="Keep screen on in games" sub="Your phone won't dim or lock while a game is in play." on={settings.keepAwake !== false} onChange={(v) => set('keepAwake', v)} />
      </Group>
      <Backup />
      <AppVersion />
    </Modal>
  );
}

const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;

/** Save all progress to a file, or bring it back from one. */
function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState<{ savedAt?: string; data: Data; solved: number } | null>(null);
  const save = async () => {
    const day = new Date().toISOString().slice(0, 10);
    const name = `tabula-backup-${day}.json`;
    const file = new File([backupText()], name, { type: 'application/json' });
    // Phones: the share sheet lets the player save it to Files or Drive, or send it on.
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Tabula backup' });
        setNote('Backup saved.');
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote('Backup saved to your downloads.');
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    const b = readBackup(await f.text());
    if (input.current) input.current.value = '';
    if (!b) { setNote('That file isn\u2019t a Tabula backup.'); return; }
    setPending(b);
  };
  const when = pending?.savedAt ? new Date(pending.savedAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '';
  return (
    <Group title="Progress">
      <p className="muted" style={{ fontSize: 16, lineHeight: 1.45, padding: '10px 0 4px' }}>
        Progress is saved only on this device. Save a backup to keep it safe, or to move it to a new phone.
      </p>
      <div style={{ display: 'flex', gap: 10, padding: '10px 0' }}>
        <button className="pill-btn" onClick={save}>Save a backup</button>
        <button className="pill-btn" onClick={() => input.current?.click()}>Restore</button>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {note && <p className="muted" role="status" style={{ fontSize: 15, paddingBottom: 6 }}>{note}</p>}
      {pending && (
        <Confirm
          title="Restore this backup?"
          body={`${when ? `Saved ${when}, with` : 'It has'} ${pending.solved} puzzle${pending.solved === 1 ? '' : 's'} solved. It replaces all progress and settings on this device.`}
          yes="Restore"
          onYes={() => { restore(pending.data); setNote('Backup restored.'); }}
          onClose={() => setPending(null)}
        />
      )}
    </Group>
  );
}

function AppVersion() {
  const [state, setState] = useState<'idle' | 'checking' | 'ready' | 'current' | 'offline' | 'unavailable' | 'reloading'>('idle');
  const check = async () => {
    setState('checking');
    setState(await checkForUpdate());
  };
  const note = { idle: '', checking: 'Checking…', current: 'You have the latest build.', offline: 'Could not reach the server.', unavailable: 'Updates are not available in this browser view.', ready: 'A newer build is ready.', reloading: 'Reloading…' }[state];
  const built = new Date(__BUILT_AT__);
  return (
    <Group title="App">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 18, fontWeight: 500 }} className="num">Build {__BUILD__}{__COMMIT__ && <span className="muted" style={{ fontWeight: 400 }}> · {__COMMIT__}</span>}</div>
          <div className="muted num" style={{ fontSize: 15, marginTop: 2 }}>{note || `Built ${built.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${built.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`}</div>
        </div>
        {state === 'ready' || state === 'reloading'
          ? <button className="pill-btn" style={{ background: 'var(--ink)', color: 'var(--paper)' }} disabled={state === 'reloading'} onClick={() => { setState('reloading'); applyUpdate(); }}>{state === 'reloading' ? 'Reloading…' : 'Reload'}</button>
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
