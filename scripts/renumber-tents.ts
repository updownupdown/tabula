/**
 * One-off migration to pack version 2: numbers run in difficulty order
 * (Easy, Medium, Hard, Expert), smaller boards first within a band, and an
 * Expert band of 14x14 puzzles is added. Writes the old-to-new number map so
 * saved progress can follow its puzzle. Run once: npx tsx scripts/renumber-tents.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { generate } from '../src/engine/tents/generator';
import { TENT } from '../src/engine/tents/model';
import type { PackPuzzle, TentsPack } from '../src/packs/types';

const OUT = new URL('../src/packs/tents.json', import.meta.url);
const MAP = new URL('../src/packs/tents-v2-map.json', import.meta.url);
const EXPERT = 40;

const pack: TentsPack = JSON.parse(readFileSync(OUT, 'utf8'));
if (pack.version >= 2) throw new Error('Pack is already version 2.');

const seen = new Set(pack.puzzles.map((p) => p.trees.join(',') + '|' + p.rows));
const experts: { score: number; p: PackPuzzle }[] = [];
for (let s = 1; experts.length < EXPERT && s < 100000; s++) {
  const seed = 20_000_003 + s * 7919;
  const g = generate(14, 14, seed, s % 2 ? 0.16 : 0.18);
  if (!g || g.grade !== 5) continue;
  const key = g.puzzle.trees.join(',') + '|' + g.puzzle.rows;
  if (seen.has(key)) continue;
  seen.add(key);
  const tents: number[] = [];
  g.solution.forEach((v, i) => v === TENT && tents.push(i));
  experts.push({ score: g.score, p: { n: 0, rows: 14, cols: 14, trees: g.puzzle.trees, rowClues: g.puzzle.rowClues, colClues: g.puzzle.colClues, tents, grade: 5, seed } });
}
if (experts.length < EXPERT) throw new Error(`only ${experts.length} expert puzzles`);
experts.sort((a, b) => a.score - b.score);

const band = (g: number) => Math.max(g, 2);
const old = [...pack.puzzles].sort((a, b) => band(a.grade) - band(b.grade) || a.rows - b.rows || a.n - b.n);
const map: Record<number, number> = {};
const puzzles: PackPuzzle[] = [];
for (const p of old) {
  map[p.n] = puzzles.length + 1;
  puzzles.push({ ...p, n: puzzles.length + 1 });
}
for (const e of experts) puzzles.push({ ...e.p, n: puzzles.length + 1 });

writeFileSync(OUT, JSON.stringify({ type: 'tents', version: 2, puzzles }));
writeFileSync(MAP, JSON.stringify(map));
const counts: Record<number, number> = {};
puzzles.forEach((p) => (counts[band(p.grade)] = (counts[band(p.grade)] ?? 0) + 1));
console.log('version 2:', puzzles.length, 'puzzles', counts);
