import { makeRng } from '../../engine/rng';
import { allCodes, type CodeData, grade, load, score } from './engine';

const CODES = new Map<string, number[][]>();
export function generate(len: number, top: number, seed: number, maxTier = 4) {
  const rng = makeRng(seed), key = `${len}/${top}`;
  if (!CODES.has(key)) CODES.set(key, allCodes(len, top));
  const all = CODES.get(key)!, pick = () => all[Math.floor(rng() * all.length)];
  const code = pick();
  let left = all, guesses: CodeData['guesses'] = [];
  for (let k = 0; k < 40 && left.length > 1 && guesses.length < 8; k++) {
    const g = pick(), s = score(g, code);
    // A guess that all but gives the code away is no fun.
    if (s.hit >= len - 1 || (s.hit === 0 && s.near === 0 && rng() < 0.6)) continue;
    const l = left.filter((c) => { const t = score(g, c); return t.hit === s.hit && t.near === s.near; });
    if (l.length < left.length) { guesses.push({ g, ...s }); left = l; }
  }
  if (left.length > 1) return null;
  const one = (gs: CodeData['guesses']) => all.filter((c) => gs.every((q) => { const t = score(q.g, c); return t.hit === q.hit && t.near === q.near; })).length === 1;
  for (let i = 0; i < guesses.length;) { const less = guesses.filter((_, j) => j !== i); if (one(less)) guesses = less; else i++; }
  const d: CodeData = { len, top, guesses }, g = grade(load(d), maxTier);
  return g.tier ? { d, sol: [...code, ...new Array(top).fill(0)], tier: g.tier, steps: g.steps, hard: g.hard } : null;
}
