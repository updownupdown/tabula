/**
 * Each puzzle's and game's colours, taken from its board: one base colour per
 * item (picked from the board's own palette), turned into a button colour,
 * a pale background and a dark text colour for light and dark mode.
 * Writes src/app/art/palette.css. Run: node scripts/make-palette.mjs
 */
import { writeFileSync } from 'node:fs';

const BASE = {
  // Puzzles
  arrows: '#33475b', between: '#a85a3a', binary: '#b4683f', blocks: '#b9775f', bridges: '#2d7a82', cages: '#244470',
  colournono: '#538fa8', 'cross-sums': '#6b4f3a', detour: '#3f8dbd', dominoes: '#2f5a46', dotpairs: '#2e6b8a', doubles: '#2d6640',
  fleet: '#2667a3', futoshiki: '#3b5a4a', galaxies: '#3e4291', islands: '#2f8ea2', killer: '#2f5fa7', letters: '#2f62a8',
  lighthouses: '#2f4a66', lights: '#414a5c', links: '#2e8a57', loop: '#5f8a45', magnets: '#a63a34', mines: '#5f8f4a',
  mosaic: '#5b3a86', network: '#2f6fae', nonograms: '#7d6f58', numberplace: '#1f7a78', numpath: '#2b3a5a', pearls: '#6a4a6e',
  rects: '#5f9a4e', regions: '#9a620e', ripples: '#4f7f8f', rooms: '#b8704a', shade: '#5a5f6e', sight: '#c4652f',
  signpost: '#2f5fa7', slant: '#c65a4a', stars: '#2a4280', statues: '#5f8a4c', tanks: '#3f8fb0', tetro: '#5e8f8a',
  thermo: '#c2412f', towers: '#a8714f', towersums: '#a8714f', tracks: '#7a5236', wall: '#c06a42', weights: '#7a4a6a',
  'runs': '#26344a',
  'mirrors': '#2b3466',
  'triangles': '#2f5f6a',
  'balloons': '#3d5266',
  'countryroad': '#4c6b45',
  'golf': '#2f5b3a',
  'fourcolours': '#2f5ea8',
  stones: '#a9763f',
  mobile: '#b8452f',
  packing: '#8a5a34',
  lasers: '#4b3f8f',
  liars: '#a8506a',
  code: '#3f5560',
  cipher: '#4a6a52',
  winds: '#2f7f9e',
  twins: '#6e4630',
  numfit: '#4a5a86',
  yinyang: '#8a6a4a',
  // Games
  achi: '#8a4a2a', alquerque: '#3d5a9a', backgammon: '#2f5d4a', bao: '#9b6a3a', brandubh: '#7a5a38', dara: '#9a5b1e',
  dots: '#d0503c', draughts: '#4f7a4a', fanorona: '#b07040', 'four-in-a-row': '#2c6f86', 'fox-and-geese': '#c8642a',
  go: '#a8834a', gomoku: '#a8834a', 'hare-and-hounds': '#6a7a48', hex: '#6a482b', hnefatafl: '#7a5a38', 'int-draughts': '#9a6a45',
  konane: '#7d7065', mancala: '#a8763e', morris: '#7a6446', 'mu-torere': '#b5362a', 'nine-holes': '#8c7656', oware: '#8b5224',
  pachisi: '#b23a48', puluc: '#a8804a', reversi: '#3f8a5a', seega: '#a88a58', senet: '#3d6f8e', shisima: '#2f6f74',
  surakarta: '#a34a2b', tablut: '#7a5a38', toguz: '#a7592b', turkish: '#6b4a2a', 'twelve-morris': '#865c3e', ur: '#2a4479',
  yote: '#a88a50',
};

// sRGB <-> OKLCH
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function toOklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
function toHex([L, C, H]) {
  for (let c = C; c >= 0; c -= 0.002) {
    const A = c * Math.cos(H), B = c * Math.sin(H);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (rgb.every((x) => x >= -0.001 && x <= 1.001)) return '#' + rgb.map((x) => Math.round(Math.min(1, Math.max(0, gam(Math.max(0, x)))) * 255).toString(16).padStart(2, '0')).join('');
  }
  return '#808080';
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const light = [], dark = [];
for (const [id, hex] of Object.entries(BASE)) {
  const [L, C, H] = toOklch(hex);
  const v = (k, x) => `--c-${id}${k}: ${x};`;
  light.push([
    v('', toHex([clamp(L, 0.44, 0.56), Math.max(C, 0.03), H])),
    v('-sky', toHex([0.95, Math.min(C * 0.3, 0.032), H])),
    v('-tint', toHex([0.915, Math.min(C * 0.45, 0.05), H])),
    v('-ink', toHex([0.38, Math.min(C, 0.085), H])),
  ].join(' '));
  dark.push([
    v('', toHex([clamp(L + 0.12, 0.56, 0.63), Math.max(C, 0.04), H])),
    v('-sky', toHex([0.27, Math.min(C * 0.35, 0.035), H])),
    v('-tint', toHex([0.32, Math.min(C * 0.5, 0.05), H])),
    v('-ink', toHex([0.84, Math.min(C * 0.7, 0.08), H])),
  ].join(' '));
}
const block = (rows) => rows.map((r) => `  ${r}`).join('\n');
writeFileSync('src/app/art/palette.css', `/* Made by scripts/make-palette.mjs from each board's own colours. */
:root {
${block(light)}
}
@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) {
${block(dark)}
} }
:root[data-theme='dark'] {
${block(dark)}
}
`);
console.log(Object.keys(BASE).length, 'items');
