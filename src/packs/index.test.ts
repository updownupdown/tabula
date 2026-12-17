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
  it('covers every puzzle pack', () => {
    const packs = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.json') && !['index.json', 'tents.json', 'tents-v2-map.json', 'guess-v2-replaced.json', 'fun-v3-replaced.json'].includes(f));
    expect(packs.length).toBe(Object.keys(IDX).length);
  });
});
