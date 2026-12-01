import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { applyUpdate, checkForUpdate } from './pwa';
import { Close } from './icons';
import { applyTheme, update, useData } from './store';
/** Full-screen modal with a margin all round; a close button, Escape, or a tap outside closes it. */
export function Modal({ onClose, children, title }) {
    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [onClose]);
    return (_jsx("div", { className: "modal-layer", onClick: onClose, children: _jsxs("section", { className: "modal", role: "dialog", "aria-modal": "true", "aria-label": title, onClick: (e) => e.stopPropagation(), children: [_jsxs("header", { className: "modal-head", children: [_jsx("h2", { children: title }), _jsx("button", { className: "round-btn", "aria-label": "Close", onClick: onClose, children: _jsx(Close, {}) })] }), _jsx("div", { className: "modal-body", children: children })] }) }));
}
function Toggle({ label, sub, on, onChange }) {
    return (_jsxs("button", { role: "switch", "aria-checked": on, onClick: () => onChange(!on), style: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 0', border: 0, background: 'transparent', textAlign: 'left' }, children: [_jsxs("span", { style: { flex: 1 }, children: [_jsx("span", { style: { display: 'block', fontSize: 16, fontWeight: 500 }, children: label }), sub && _jsx("span", { className: "muted", style: { display: 'block', fontSize: 13, marginTop: 2 }, children: sub })] }), _jsx("span", { className: `switch${on ? ' on' : ''}`, children: _jsx("span", {}) })] }));
}
const Group = ({ title, children }) => (_jsxs("section", { style: { marginTop: 8 }, children: [_jsx("h3", { className: "muted", style: { fontSize: 12, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', padding: '12px 0 4px' }, children: title }), children] }));
/** App settings; inside a game, that game's own settings appear first, labelled with its name. */
export function SettingsModal({ onClose, game }) {
    const { settings } = useData();
    const set = (k, v) => update((d) => { d.settings[k] = v; });
    return (_jsxs(Modal, { onClose: onClose, title: "Settings", children: [game === 'tents' && (_jsxs(Group, { title: "Tents settings", children: [_jsx(Toggle, { label: "Auto-grass", sub: "When you place a tent, fill grass around it, and finish a line once it has all its tents. Removing the tent takes that grass away again.", on: settings.autoGrass, onChange: (v) => set('autoGrass', v) }), _jsx(Toggle, { label: "Fade finished clues", sub: "Grey out a row or column number once its count is met.", on: settings.showClueState, onChange: (v) => set('showClueState', v) })] })), _jsxs(Group, { title: game ? 'All games' : 'General', children: [_jsx("div", { style: { padding: '8px 0 6px', fontSize: 16, fontWeight: 500 }, children: "Appearance" }), _jsx("div", { className: "seg", children: ['system', 'light', 'dark'].map((t) => (_jsx("button", { "aria-pressed": settings.theme === t, onClick: () => { set('theme', t); applyTheme(t); }, children: t === 'system' ? 'Automatic' : t === 'light' ? 'Light' : 'Night' }, t))) }), _jsx(Toggle, { label: "Sound", sub: "Soft taps and a gentle chord when you finish.", on: settings.sound, onChange: (v) => set('sound', v) })] }), _jsx(AppVersion, {}), _jsx("p", { className: "muted", style: { fontSize: 13, marginTop: 12 }, children: "Progress is saved on this device." })] }));
}
function AppVersion() {
    const [state, setState] = useState('idle');
    const check = async () => {
        setState('checking');
        setState(await checkForUpdate());
    };
    const note = { idle: '', checking: 'Checking…', current: 'You have the latest build.', offline: 'Could not reach the server.', unavailable: 'Updates are not available in this browser view.', ready: 'A newer build is ready.' }[state];
    const built = new Date(__BUILT_AT__);
    return (_jsx(Group, { title: "App", children: _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0' }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsxs("div", { style: { fontSize: 16, fontWeight: 500 }, className: "num", children: ["Build ", __BUILD__, __COMMIT__ && _jsxs("span", { className: "muted", style: { fontWeight: 400 }, children: [" \u00B7 ", __COMMIT__] })] }), _jsx("div", { className: "muted num", style: { fontSize: 13, marginTop: 2 }, children: note || `Built ${built.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${built.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` })] }), state === 'ready'
                    ? _jsx("button", { className: "pill-btn", style: { background: 'var(--ink)', color: 'var(--paper)' }, onClick: applyUpdate, children: "Reload" })
                    : _jsx("button", { className: "pill-btn", onClick: check, disabled: state === 'checking', children: "Check for update" })] }) }));
}
