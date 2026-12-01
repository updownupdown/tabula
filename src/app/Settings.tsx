import { ReactNode, useEffect } from 'react';
import { applyTheme, Settings, update, useData } from './store';

export function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <section className="sheet" role="dialog" aria-label={label}>
        <div className="handle" />
        {children}
      </section>
    </>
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

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { settings } = useData();
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => update((d) => { d.settings[k] = v; });
  return (
    <Sheet onClose={onClose} label="Settings">
      <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 8 }}>Settings</h2>
      <div style={{ padding: '8px 0 4px', fontSize: 16, fontWeight: 500 }}>Appearance</div>
      <div className="seg">
        {(['system', 'light', 'dark'] as const).map((t) => (
          <button key={t} aria-pressed={settings.theme === t} onClick={() => { set('theme', t); applyTheme(t); }}>
            {t === 'system' ? 'Automatic' : t === 'light' ? 'Light' : 'Night'}
          </button>
        ))}
      </div>
      <Toggle label="Sound" sub="Soft taps and a gentle chord when you finish." on={settings.sound} onChange={(v) => set('sound', v)} />
      <Toggle label="Auto-grass" sub="Fill grass in lines that already have all their tents, and around each tent." on={settings.autoGrass} onChange={(v) => set('autoGrass', v)} />
      <Toggle label="Fade finished clues" sub="Grey out a row or column number once its count is met." on={settings.showClueState} onChange={(v) => set('showClueState', v)} />
      <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Progress is saved on this device.</p>
    </Sheet>
  );
}
