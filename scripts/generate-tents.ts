/**
 * Builds the numbered Tents pack: 8 chapters of 25, easiest first.
 * Published numbers must never change, so this script only APPENDS chapters
 * that are not in the pack yet. Run: npm run generate:tents
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { generate } from '../src/engine/tents/generator';
import { TENT } from '../src/engine/tents/model';
import type { PackPuzzle, TentsPack } from '../src/packs/types';

const OUT = new URL('../src/packs/tents.json', import.meta.url);

// size, allowed grades (hardest tier), seed base
const CHAPTERS: { size: number; grades: number[] }[] = [
  { size: 6, grades: [2] },
  { size: 8, grades: [2, 3] },
  { size: 8, grades: [3] },
  { size: 10, grades: [2, 3] },
  { size: 10, grades: [3, 4] },
  { size: 12, grades: [3] },
  { size: 12, grades: [3, 4] },
  { size: 12, grades: [4] },
];
const PER_CHAPTER = 25;

const pack: TentsPack = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { type: 'tents', version: 1, puzzles: [] };
// Version 2 numbers puzzles in difficulty bands (see renumber-tents.ts); new puzzles need a new band layout, not chapters.
if (pack.version >= 2) throw new Error('The pack is version 2 and its numbers are final. This chapter script only built version 1.');
const seen = new Set(pack.puzzles.map((p) => p.trees.join(',') + '|' + p.rows));

for (let ch = Math.floor(pack.puzzles.length / PER_CHAPTER); ch < CHAPTERS.length; ch++) {
  const spec = CHAPTERS[ch];
  const found: { score: number; p: PackPuzzle }[] = [];
  // Mixed-grade chapters take an even share of each grade so they ramp.
  const quota: Record<number, number> = {};
  spec.grades.forEach((g, k) => (quota[g] = Math.floor(PER_CHAPTER / spec.grades.length) + (k < PER_CHAPTER % spec.grades.length ? 1 : 0)));
  for (let s = 1; found.length < PER_CHAPTER && s < 200000; s++) {
    const seed = (ch + 1) * 1_000_003 + s * 7919;
    const g = generate(spec.size, spec.size, seed, 0.2);
    if (!g) continue;
    const grade = Math.max(g.grade, 1);
    if (!quota[grade]) continue;
    const key = g.puzzle.trees.join(',') + '|' + g.puzzle.rows;
    if (seen.has(key)) continue;
    seen.add(key);
    quota[grade]--;
    const tents: number[] = [];
    g.solution.forEach((v, i) => v === TENT && tents.push(i));
    found.push({
      score: g.score,
      p: { n: 0, rows: g.puzzle.rows, cols: g.puzzle.cols, trees: g.puzzle.trees, rowClues: g.puzzle.rowClues, colClues: g.puzzle.colClues, tents, grade, seed },
    });
  }
  if (found.length < PER_CHAPTER) throw new Error(`chapter ${ch + 1}: only ${found.length} puzzles`);
  found.sort((a, b) => a.score - b.score);
  for (const f of found) {
    f.p.n = pack.puzzles.length + 1;
    pack.puzzles.push(f.p);
  }
  console.log(`chapter ${ch + 1}: ${spec.size}x${spec.size}, grades ${spec.grades.join('/')} -> No. ${pack.puzzles.length - PER_CHAPTER + 1} to ${pack.puzzles.length}`);
}

writeFileSync(OUT, JSON.stringify(pack));
console.log(`wrote ${pack.puzzles.length} puzzles`);
