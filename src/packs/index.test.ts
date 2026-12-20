import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import index from './index.json';

const IDX = index as Record<string, { grades: string; sizes: string[]; size: string }>;
const file = (id: string) => (id === 'cross-sums' ? 'crosssums' : id);

describe('pack index', () => {
  it('matches every pack (run scripts/pack-index.ts after changing a pack)', () => {
    for (const [id, ix] of Object.entries(IDX)) {
      const pack = JSON.parse(readFileSync(new URL(`./${file(id)}.json`, import.meta.url), 'utf8')) as { puzzles: { grade: number }[] };
      expect(ix.grades, id).toBe(pack.puzzles.map((p) => p.grade).join(''));
      expect(ix.size.length, id).toBe(pack.puzzles.length);
    }
  });
  it('shows each puzzle at its own size (a pack can keep its grades and still move sizes)', async () => {
    let checked = 0;
    for (const dir of readdirSync(new URL('../puzzles/', import.meta.url), { withFileTypes: true }).filter((e) => e.isDirectory())) {
      const mod = await import(`../puzzles/${dir.name}/def.tsx`).catch(() => null);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const def = mod && (Object.values(mod).find((x: any) => x && typeof x === 'object' && 'pack' in x && 'sizeLabel' in x) as any);
      if (!def) continue;
      const ix = IDX[def.id];
      const pack = JSON.parse(readFileSync(new URL(`./${file(def.id)}.json`, import.meta.url), 'utf8')) as { puzzles: unknown[] };
      pack.puzzles.forEach((e, k) => expect(ix.sizes[parseInt(ix.size[k], 36)], `${def.id} #${k + 1}`).toBe(def.sizeLabel(def.load(e))));
      checked++;
    }
    expect(checked).toBeGreaterThan(40);
  }, 120_000);
  it('covers every puzzle pack', () => {
    const packs = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.json') && !['index.json', 'tents.json', 'tents-v2-map.json', 'guess-v2-replaced.json', 'fun-v3-replaced.json'].includes(f));
    expect(packs.length).toBe(Object.keys(IDX).length);
  });
});
