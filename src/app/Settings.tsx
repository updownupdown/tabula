import { ReactNode, useEffect } from 'react';
import { Close } from './icons';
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
        <span style={{ display: 'block', fontSize: 16, fontWeight: 500 }}>{label}</span>
        {sub && <span className="muted" style={{ display: 'block', fontSize: 13, marginTop: 2 }}>{sub}</span>}
      </span>
      <span className={`switch${on ? ' on' : ''}`}><span /></span>
    </button>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section style={{ marginTop: 8 }}>
    <h3 className="muted" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', padding: '12px 0 4px' }}>{title}</h3>
    {children}
  </section>
);

/** App settings; inside a game, that game's own settings appear first, labelled with its name. */
export function SettingsModal({ onClose, game }: { onClose: () => void; game?: 'tents' }) {
  const { settings } = useData();
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => update((d) => { d.settings[k] = v; });
  return (
    <Modal onClose={onClose} title="Settings">
      {game === 'tents' && (
        <Group title="Tents settings">
          <Toggle label="Auto-grass" sub="When you place a tent, fill grass around it, and finish a line once it has all its tents. Removing the tent takes that grass away again." on={settings.autoGrass} onChange={(v) => set('autoGrass', v)} />
          <Toggle label="Fade finished clues" sub="Grey out a row or column number once its count is met." on={settings.showClueState} onChange={(v) => set('showClueState', v)} />
        </Group>
      )}
      <Group title={game ? 'All games' : 'General'}>
        <div style={{ padding: '8px 0 6px', fontSize: 16, fontWeight: 500 }}>Appearance</div>
        <div className="seg">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <button key={t} aria-pressed={settings.theme === t} onClick={() => { set('theme', t); applyTheme(t); }}>
              {t === 'system' ? 'Automatic' : t === 'light' ? 'Light' : 'Night'}
            </button>
          ))}
        </div>
        <Toggle label="Sound" sub="Soft taps and a gentle chord when you finish." on={settings.sound} onChange={(v) => set('sound', v)} />
      </Group>
      <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Progress is saved on this device.</p>
    </Modal>
  );
}
