/**
 * Writes src/packs/index.json: for every puzzle pack, each puzzle's grade and
 * size label, so lists and the home screen work without loading the packs.
 * Run after creating or changing a pack: npx tsx scripts/pack-index.ts
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = new URL('../src/packs/index.json', import.meta.url);
// Start from an empty index so the defs can load while we build the real one.
writeFileSync(OUT, '{}');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const defs: any[] = [];
for (const dir of readdirSync(new URL('../src/puzzles/', import.meta.url), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const mod = await import(`../src/puzzles/${dir.name}/def.tsx`).catch(() => null);
  if (mod) defs.push(...Object.values(mod).filter((x) => x && typeof x === 'object' && 'pack' in (x as object) && 'sizeLabel' in (x as object)));
}
const out: Record<string, { grades: string; sizes: string[]; size: string }> = {};
for (const def of defs.sort((a, b) => a.id.localeCompare(b.id))) {
  const file = readFileSync(new URL(`../src/packs/${packFile(def.id)}.json`, import.meta.url), 'utf8');
  const pack = JSON.parse(file) as { puzzles: { n: number; grade: number; d: unknown; sol: number[] }[] };
  const sizes: string[] = [];
  let size = '';
  for (const e of pack.puzzles) {
    const label = def.sizeLabel(def.load(e));
    let k = sizes.indexOf(label);
    if (k < 0) { k = sizes.length; sizes.push(label); }
    if (k > 35) throw new Error(`${def.id}: too many size labels`);
    size += k.toString(36);
  }
  out[def.id] = { grades: pack.puzzles.map((e) => e.grade).join(''), sizes, size };
}
writeFileSync(OUT, JSON.stringify(out));
console.log('indexed', Object.keys(out).join(', '));

function packFile(id: string) {
  return id === 'cross-sums' ? 'crosssums' : id;
}
