import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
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
    const [dismissed, setDismissed] = useState(false);
    useEffect(() => applyTheme(getData().settings.theme), []);
    useEffect(() => onUpdateReady(() => setUpdateReady(true)), []);
    let screen;
    if (route.name === 'play' && route.type === 'tents')
        screen = _jsx(TentsGame, { n: route.n });
    else if (route.name === 'type' && route.type === 'tents')
        screen = _jsx(TentsList, {});
    else
        screen = _jsx(Home, { tab: route.name === 'home' ? route.tab : 'today' });
    return (_jsxs(_Fragment, { children: [screen, updateReady && !dismissed && route.name !== 'play' && (_jsxs("div", { className: "update-banner", role: "status", children: [_jsx("span", { className: "ub-icon", "aria-hidden": "true", children: _jsxs("svg", { width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: [_jsx("path", { d: "M20 11a8 8 0 1 0-2.3 5.7" }), _jsx("path", { d: "M20 4v7h-7" })] }) }), _jsxs("span", { className: "ub-text", children: [_jsx("strong", { children: "New version ready" }), _jsx("span", { children: "Takes a second." })] }), _jsx("button", { className: "ub-reload", onClick: applyUpdate, children: "Reload" }), _jsx("button", { className: "ub-close", "aria-label": "Not now", onClick: () => setDismissed(true), children: _jsx("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", children: _jsx("path", { d: "M6 6l12 12M18 6L6 18" }) }) })] }))] }));
}
