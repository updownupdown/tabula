/**
 * Header art and thumbnails for every puzzle and game, cut from the real
 * board: a puzzle's first pack entry solved, a game a few moves in. The
 * boards are rendered to SVG markup once, here, so the app ships pictures
 * without loading any packs. Colours stay CSS variables, so the art follows
 * each board's look in light and dark. Run after changing a board's look:
 *   npm run art
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const g = globalThis as any;
g.window ??= { innerWidth: 390, innerHeight: 800, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {}, devicePixelRatio: 2 };
g.document ??= { documentElement: { dataset: {} }, addEventListener() {}, removeEventListener() {} };
g.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
g.navigator ??= { userAgent: 'node', vibrate() {} };

const out: Record<string, { vb: string; svg: string; grid?: string }> = {};
const only = process.argv.slice(2);

/** The board's own SVG, with its ids made unique to it so many can share a page. */
function keep(id: string, html: string) {
  // The biggest SVG in what the board renders is the board itself (some put small icons around it).
  let best: { at: number; vb: string; area: number } | null = null;
  for (const t of html.matchAll(/<svg[^>]*viewBox="([^"]+)"[^>]*>/g)) {
    const [, , w, h] = t[1].split(/[\s,]+/).map(Number);
    if (!best || w * h > best.area) best = { at: t.index!, vb: t[1], area: w * h };
  }
  if (!best) { console.error(id, 'no svg found'); return; }
  const open = html.indexOf('>', best.at) + 1;
  let depth = 1, k = open;
  const tag = /<svg[\s>]|<\/svg>/g;
  tag.lastIndex = open;
  for (let t; depth && (t = tag.exec(html)); ) { depth += t[0] === '</svg>' ? -1 : 1; k = t.index; }
  const m = [null, best.vb, html.slice(open, k)] as const;
  const pre = `a-${id.replace(/[^a-z0-9]/g, '')}-`;
  const svg = m[2]
    .replace(/ id="([^"]+)"/g, (_, x) => ` id="${pre}${x.replace(/[^a-zA-Z0-9_-]/g, '')}"`)
    .replace(/url\(#([^)]+)\)/g, (_, x) => `url(#${pre}${x.replace(/[^a-zA-Z0-9_-]/g, '')})`)
    .replace(/href="#([^"]+)"/g, (_, x) => `href="#${pre}${x.replace(/[^a-zA-Z0-9_-]/g, '')}"`)
    // The art never animates on its own: drop entrance and flourish classes.
    .replace(/ class="[^"]*"/g, '')
    .replace(/ style="animation[^"]*"/g, '');
  // Puzzle boards say where their grid is (pad, pad, cell, cols, rows), so thumbnails can sit on whole cells.
  const grid = html.slice(best.at, open).match(/data-grid="([^"]+)"/)?.[1];
  out[id] = { vb: m[1], svg, ...(grid ? { grid } : {}) };
  console.log(id.padEnd(16), m[1].padEnd(18), svg.length);
}

for (const dir of readdirSync('src/puzzles', { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const mod = await import(`../src/puzzles/${dir.name}/def.tsx`).catch(() => null);
  const def = mod && (Object.values(mod).find((x: any) => x && x.Board && x.pack) as any);
  if (!def || (only.length && !only.includes(def.id))) continue;
  await def.pack.ensure();
  const e = def.pack.puzzles[0];
  const p = def.load(e);
  const sol = Uint8Array.from(e.sol);
  let st = { v: Uint8Array.from(e.sol), notes: def.empty(p).notes };
  if (def.finish) st = def.finish(p, st, sol);
  keep(def.id, renderToStaticMarkup(createElement(def.Board, { p, st, commit() {}, preview() {}, marks: { hl: new Set(), focus: new Set(), wrong: new Set() }, width: 340, readOnly: true, opts: {} })));
}

for (const dir of readdirSync('src/games', { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const mod = await import(`../src/games/${dir.name}/def.tsx`).catch(() => null);
  const def = mod && (Object.values(mod).find((x: any) => x && x.Board && x.initial) as any);
  if (!def || (only.length && !only.includes(def.id))) continue;
  // A few moves in, the same way the How to play demo opens a game.
  let s = def.initial();
  let last = null;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let ply = 0; ply < 8 && !def.outcome(s); ply++) {
    const ms = def.moves(s);
    if (!ms.length) break;
    const sign = def.turn(s) === 0 ? 1 : -1;
    const scored = ms.map((m: any) => ({ m, v: sign * def.evaluate(def.play(s, m)) + rnd() * 25 }));
    scored.sort((a: any, b: any) => b.v - a.v);
    last = scored[0].m;
    s = def.play(s, last);
  }
  keep(def.id, renderToStaticMarkup(createElement(def.Board, { s, moves: [], onMove() {}, last: null, you: 0, width: 340 })));
}

const file = 'src/app/art/boards.json';
let prev: Record<string, unknown> = {};
try { prev = JSON.parse(readFileSync(file, 'utf8')); } catch { /* first run */ }
// Keep each thumbnail's chosen spot (scripts/pick-focus.cjs) until it is picked again.
for (const [id, x] of Object.entries(out)) (x as any).focus = (prev[id] as any)?.focus;
writeFileSync(file, JSON.stringify({ ...prev, ...out }));
console.log(`${Object.keys(out).length} boards written to ${file}`);
