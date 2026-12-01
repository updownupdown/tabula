import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Home } from './Home';
import { TentsList } from './TentsList';
import { TentsGame } from './tents/TentsGame';
import { useRoute } from './router';
import { applyTheme, getData } from './store';
import { onUpdateReady, applyUpdate } from './pwa';
export function App() {
    const route = useRoute();
    const [updateReady, setUpdateReady] = useState(false);
    useEffect(() => applyTheme(getData().settings.theme), []);
    useEffect(() => onUpdateReady(() => setUpdateReady(true)), []);
    let screen;
    if (route.name === 'play' && route.type === 'tents')
        screen = _jsx(TentsGame, { n: route.n });
    else if (route.name === 'type' && route.type === 'tents')
        screen = _jsx(TentsList, {});
    else
        screen = _jsx(Home, { tab: route.name === 'home' ? route.tab : 'today' });
    return (_jsxs(_Fragment, { children: [screen, updateReady && route.name !== 'play' && (_jsx("button", { onClick: applyUpdate, style: { position: 'fixed', left: '50%', transform: 'translateX(-50%)', top: 'calc(12px + env(safe-area-inset-top))', boxShadow: '0 12px 30px -12px rgba(0,0,0,.45)', animation: 'rise 220ms ease', border: 0, borderRadius: 16, padding: '12px 18px', background: 'var(--hero)', color: 'var(--hero-ink)', fontSize: 15, fontWeight: 500, zIndex: 40 }, children: "A new version is ready \u00B7 Reload" }))] }));
}
