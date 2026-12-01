import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const TentsIcon = ({ size = 34 }) => (_jsxs("svg", { width: size, height: size, viewBox: "0 0 40 40", "aria-hidden": "true", children: [_jsx("path", { d: "M4 33 L14 15 L24 33 Z", fill: "var(--tent)" }), _jsx("path", { d: "M14 15 L14 33", stroke: "var(--tent-dark)", strokeWidth: "1.5" }), _jsx("circle", { cx: "29", cy: "17", r: "7", fill: "var(--tree)" }), _jsx("rect", { x: "28", y: "23", width: "2.4", height: "10", rx: "1", fill: "var(--trunk)" })] }));
export const ICONS = { TentsIcon };
export const CATALOG = [
    {
        id: 'tents', family: 'Placement', name: 'Tents', kind: 'puzzle', tagline: 'A tent beside every tree. Tents never touch.',
        color: 'var(--tents)', tint: 'var(--tents-tint)', inkColor: 'var(--tents-ink)', ready: true, icon: _jsx(TentsIcon, {}),
    },
    {
        id: 'nonograms', family: 'Shading', name: 'Nonograms', kind: 'puzzle', tagline: 'Paint the cells to match the clues.',
        color: 'var(--nonograms)', tint: 'rgba(51,85,166,.14)', inkColor: 'var(--nonograms)', ready: false,
        icon: (_jsx("svg", { width: "30", height: "30", viewBox: "0 0 30 30", "aria-hidden": "true", children: _jsxs("g", { fill: "var(--nonograms)", children: [_jsx("rect", { x: "1", y: "1", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "8", y: "1", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "22", y: "1", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "8", y: "8", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "15", y: "8", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "1", y: "15", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "15", y: "15", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "22", y: "15", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "8", y: "22", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "15", y: "22", width: "6", height: "6", rx: "1" })] }) })),
    },
    {
        id: 'futoshiki', family: 'Numbers', name: 'Futoshiki', kind: 'puzzle', tagline: 'Fill the square; respect every sign.',
        color: 'var(--futoshiki)', tint: 'rgba(138,63,143,.14)', inkColor: 'var(--futoshiki)', ready: false,
        icon: (_jsxs("svg", { width: "34", height: "34", viewBox: "0 0 40 40", "aria-hidden": "true", children: [_jsx("rect", { x: "2", y: "10", width: "15", height: "15", rx: "4", fill: "var(--futoshiki)" }), _jsx("rect", { x: "23", y: "10", width: "15", height: "15", rx: "4", fill: "none", stroke: "var(--futoshiki)", strokeWidth: "2" }), _jsx("path", { d: "M18.5 14.5 L21.5 17.5 L18.5 20.5", fill: "none", stroke: "var(--futoshiki)", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" })] })),
    },
    {
        id: 'cross-sums', family: 'Numbers', name: 'Cross Sums', kind: 'puzzle', tagline: 'Digits that add up, never repeating.',
        color: 'var(--kakuro)', tint: 'rgba(194,87,27,.14)', inkColor: 'var(--kakuro)', ready: false,
        icon: (_jsxs("svg", { width: "32", height: "32", viewBox: "0 0 32 32", "aria-hidden": "true", children: [_jsx("rect", { x: "1", y: "1", width: "14", height: "14", rx: "3", fill: "var(--kakuro)" }), _jsx("path", { d: "M2 2 L14 14", stroke: "var(--card)", strokeWidth: "1.4" }), _jsx("rect", { x: "17", y: "1", width: "14", height: "14", rx: "3", fill: "none", stroke: "var(--kakuro)", strokeWidth: "1.6" }), _jsx("rect", { x: "1", y: "17", width: "14", height: "14", rx: "3", fill: "none", stroke: "var(--kakuro)", strokeWidth: "1.6" }), _jsx("rect", { x: "17", y: "17", width: "14", height: "14", rx: "3", fill: "none", stroke: "var(--kakuro)", strokeWidth: "1.6" })] })),
    },
    {
        id: 'bridges', family: 'Loops and lines', name: 'Bridges', kind: 'puzzle', tagline: 'Link every island with the right bridges.',
        color: 'var(--hashi)', tint: 'rgba(25,128,138,.14)', inkColor: 'var(--hashi)', ready: false,
        icon: (_jsxs("svg", { width: "34", height: "34", viewBox: "0 0 40 40", "aria-hidden": "true", children: [_jsx("path", { d: "M10 13 H30 M10 17 H30", stroke: "var(--hashi)", strokeWidth: "2" }), _jsx("path", { d: "M10 15 V32", stroke: "var(--hashi)", strokeWidth: "2" }), _jsx("circle", { cx: "10", cy: "15", r: "7", fill: "var(--hashi)" }), _jsx("circle", { cx: "30", cy: "15", r: "7", fill: "var(--card)", stroke: "var(--hashi)", strokeWidth: "2" }), _jsx("circle", { cx: "10", cy: "32", r: "6", fill: "var(--card)", stroke: "var(--hashi)", strokeWidth: "2" })] })),
    },
    {
        id: 'loop', family: 'Loops and lines', name: 'Loop', kind: 'puzzle', tagline: 'Draw one loop that fits every number.',
        color: 'var(--loop)', tint: 'rgba(194,59,78,.14)', inkColor: 'var(--loop)', ready: false,
        icon: (_jsxs("svg", { width: "34", height: "34", viewBox: "0 0 40 40", "aria-hidden": "true", children: [_jsxs("g", { fill: "var(--faint)", children: [_jsx("circle", { cx: "6", cy: "6", r: "1.6" }), _jsx("circle", { cx: "20", cy: "6", r: "1.6" }), _jsx("circle", { cx: "34", cy: "6", r: "1.6" }), _jsx("circle", { cx: "6", cy: "20", r: "1.6" }), _jsx("circle", { cx: "20", cy: "20", r: "1.6" }), _jsx("circle", { cx: "34", cy: "20", r: "1.6" }), _jsx("circle", { cx: "6", cy: "34", r: "1.6" }), _jsx("circle", { cx: "20", cy: "34", r: "1.6" }), _jsx("circle", { cx: "34", cy: "34", r: "1.6" })] }), _jsx("path", { d: "M6 6 H20 V20 H34 V34 H6 Z", fill: "none", stroke: "var(--loop)", strokeWidth: "3", strokeLinejoin: "round" })] })),
    },
    {
        id: 'morris', family: 'Morris', name: "Nine Men's Morris", kind: 'game', tagline: 'Form mills, take stones. Roman era.',
        color: '#5c5a55', tint: 'rgba(92,90,85,.16)', inkColor: '#5c5a55', ready: false,
        icon: (_jsxs("svg", { width: "32", height: "32", viewBox: "0 0 32 32", "aria-hidden": "true", children: [_jsxs("g", { fill: "none", stroke: "var(--muted)", strokeWidth: "1.6", children: [_jsx("rect", { x: "2", y: "2", width: "28", height: "28" }), _jsx("rect", { x: "8", y: "8", width: "16", height: "16" }), _jsx("rect", { x: "13", y: "13", width: "6", height: "6" }), _jsx("path", { d: "M16 2v11M16 19v11M2 16h11M19 16h11" })] }), _jsx("circle", { cx: "2", cy: "2", r: "3", fill: "var(--ink)" }), _jsx("circle", { cx: "16", cy: "2", r: "3", fill: "var(--ink)" }), _jsx("circle", { cx: "30", cy: "2", r: "3", fill: "var(--ink)" }), _jsx("circle", { cx: "8", cy: "24", r: "3", fill: "var(--card)", stroke: "var(--muted)" })] })),
    },
    {
        id: 'oware', family: 'Mancala', name: 'Oware', kind: 'game', tagline: 'Sow seeds, capture twos and threes.',
        color: '#7a4a26', tint: 'rgba(122,74,38,.16)', inkColor: '#7a4a26', ready: false,
        icon: (_jsxs("svg", { width: "34", height: "34", viewBox: "0 0 40 40", "aria-hidden": "true", children: [_jsx("rect", { x: "1", y: "8", width: "38", height: "24", rx: "12", fill: "#7a4a26" }), _jsxs("g", { fill: "#5a3519", children: [_jsx("circle", { cx: "11", cy: "15", r: "4.5" }), _jsx("circle", { cx: "20", cy: "15", r: "4.5" }), _jsx("circle", { cx: "29", cy: "15", r: "4.5" }), _jsx("circle", { cx: "11", cy: "25", r: "4.5" }), _jsx("circle", { cx: "20", cy: "25", r: "4.5" }), _jsx("circle", { cx: "29", cy: "25", r: "4.5" })] }), _jsxs("g", { fill: "#e9e0cf", children: [_jsx("circle", { cx: "10", cy: "14", r: "1.3" }), _jsx("circle", { cx: "12.5", cy: "16", r: "1.3" }), _jsx("circle", { cx: "20", cy: "25", r: "1.3" }), _jsx("circle", { cx: "28", cy: "24", r: "1.3" })] })] })),
    },
    {
        id: 'draughts', family: 'Draughts', name: 'English draughts', kind: 'game', tagline: 'Jump, crown, and clear the board.',
        color: '#7e2a2a', tint: 'rgba(126,42,42,.14)', inkColor: '#7e2a2a', ready: false,
        icon: (_jsxs("svg", { width: "32", height: "32", viewBox: "0 0 32 32", "aria-hidden": "true", children: [_jsxs("g", { fill: "#e9d9c2", children: [_jsx("rect", { x: "0", y: "0", width: "8", height: "8" }), _jsx("rect", { x: "16", y: "0", width: "8", height: "8" }), _jsx("rect", { x: "8", y: "8", width: "8", height: "8" }), _jsx("rect", { x: "24", y: "8", width: "8", height: "8" }), _jsx("rect", { x: "0", y: "16", width: "8", height: "8" }), _jsx("rect", { x: "16", y: "16", width: "8", height: "8" }), _jsx("rect", { x: "8", y: "24", width: "8", height: "8" }), _jsx("rect", { x: "24", y: "24", width: "8", height: "8" })] }), _jsx("circle", { cx: "12", cy: "12", r: "5.5", fill: "#7e2a2a" }), _jsx("circle", { cx: "28", cy: "12", r: "5.5", fill: "#7e2a2a" }), _jsx("circle", { cx: "20", cy: "28", r: "5.5", fill: "#f7efe2", stroke: "#7e2a2a", strokeWidth: "1.2" })] })),
    },
];
export const PUZZLE_FAMILIES = ['Placement', 'Shading', 'Loops and lines', 'Numbers', 'Regions'];
export const GAME_FAMILIES = ['Mancala', 'Morris', 'Tafl', 'Draughts', 'Race games', 'Others'];
export const byId = (id) => CATALOG.find((c) => c.id === id);
