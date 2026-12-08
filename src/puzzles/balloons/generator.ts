import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, satisfies, solve, type BalloonsData } from './engine';

function connected(cells: number[], C: number): boolean {
  if (!cells.length) return false;
  const set = new Set(cells), seen = new Set([cells[0]]), st = [cells[0]];
  while (st.length) {
    const i = st.pop()!;
    for (const j of [i - C, i + C, i % C ? i - 1 : -1, (i + 1) % C ? i + 1 : -1]) if (set.has(j) && !seen.has(j)) { seen.add(j); st.push(j); }
  }
  return seen.size === cells.length;
}

/** Split the grid into connected regions of 2 to maxSize cells. */
function carve(R: number, C: number, rnd: () => number, maxSize: number): number[] {
  const N = R * C, region = new Array(N).fill(-1);
  let n = 0;
  for (const s of shuffle([...Array(N).keys()], rnd)) {
    if (region[s] >= 0) continue;
    const want = 2 + Math.floor(rnd() * (maxSize - 1));
    const cells = [s];
    region[s] = n;
    while (cells.length < want) {
      const front = cells.flatMap((i) => around(i, R, C)).filter((j) => region[j] < 0);
      if (!front.length) break;
      const j = front[Math.floor(rnd() * front.length)];
      region[j] = n;
      cells.push(j);
    }
    if (cells.length === 1) {
      const o = around(s, R, C);
      region[s] = region[o[Math.floor(rnd() * o.length)]];
      continue;
    }
    n++;
  }
  return region;
}

function around(i: number, R: number, C: number): number[] {
  const r = Math.floor(i / C), c = i % C, o: number[] = [];
  if (r > 0) o.push(i - C);
  if (r < R - 1) o.push(i + C);
  if (c > 0) o.push(i - 1);
  if (c < C - 1) o.push(i + 1);
  return o;
}

/**
 * Carve regions, then give each a balloon and a weight. A piece with nothing to
 * rest on turns the empty cell above (or below) it black.
 */
export function picture(R: number, C: number, rnd: () => number, maxSize: number, keep: number) {
  const N = R * C, region = carve(R, C, rnd, maxSize), black = new Array(N).fill(0), sol = new Array(N).fill(0);
  const n = Math.max(...region) + 1;
  const cellsOf = (g: number) => region.map((x, i) => (x === g ? i : -1)).filter((i) => i >= 0);
  const stillOk = (k: number) => {
    // Can cell k turn black? Only if it is empty and its region stays connected with room for two pieces.
    if (sol[k] || black[k]) return false;
    const rest = cellsOf(region[k]).filter((j) => j !== k);
    return rest.length >= 2 && connected(rest, C);
  };
  for (const g of shuffle([...Array(n).keys()], rnd)) {
    for (const [piece, dir] of [[1, -C], [2, C]] as const) {
      const opts = shuffle(cellsOf(g).filter((i) => !sol[i] && !black[i]), rnd);
      const rest = (i: number) => {
        const j = i + dir;
        if (j < 0 || j >= N || black[j] || sol[j] === piece) return 'free';
        return stillOk(j) ? 'black' : 'no';
      };
      const free = opts.filter((i) => rest(i) === 'free');
      const blk = opts.filter((i) => rest(i) === 'black');
      const pick = free.length && (rnd() < keep || !blk.length) ? free[0] : blk[0];
      if (pick === undefined) return null;
      if (rest(pick) === 'black') { const j = pick + dir; black[j] = 1; region[j] = -1; }
      sol[pick] = piece;
    }
  }
  // Renumber regions in reading order.
  const map = new Map<number, number>();
  const out = region.map((g) => { if (g < 0) return -1; if (!map.has(g)) map.set(g, map.size); return map.get(g)!; });
  return { region: out, sol, black };
}

/** Most givens a grid may need before we look for a better one. */
const p0 = (R: number, C: number) => Math.round((R * C) / 5);

export function generate(R: number, C: number, seed: number, maxTier: number, maxSize = 5, keep = 0.9) {
  const rnd = makeRng(seed);
  let pic = null;
  for (let k = 0; k < 80 && !pic; k++) pic = picture(R, C, rnd, maxSize, keep);
  if (!pic) return null;
  const { region, sol, black } = pic;
  if (!satisfies(load({ rows: R, cols: C, black, region, givens: sol.map(() => 0) }), sol)) return null;
  const givens = new Array(R * C).fill(0);
  const d: BalloonsData = { rows: R, cols: C, black, region, givens };
  // Where a second answer exists, show one of our balloons or weights that it moves.
  for (let round = 0; round < R * C; round++) {
    const p = load(d);
    const res = solve(p, 2, undefined, 50000);
    if (res.count < 0) return null;
    if (res.count === 1) {
      if (grade(p, maxTier).tier) break;
      // Unique but too hard for this band: show one more piece.
      const hide = shuffle(p.whites.filter((i) => sol[i] && !givens[i]), rnd);
      if (!hide.length) return null;
      givens[hide[0]] = sol[hide[0]];
      continue;
    }
    const other = solve(p, 1, (b) => shuffle(b, rnd), 50000, sol).first;
    if (!other) return null;
    const diff = shuffle(p.whites.filter((i) => sol[i] !== 0 && other[i] !== sol[i] && !givens[i]), rnd);
    if (!diff.length) return null;
    givens[diff[0]] = sol[diff[0]];
  }
  if (givens.filter((x) => x).length > p0(R, C) * (maxTier < 3 ? 2 : 1)) return null;
  for (const i of shuffle(givens.map((x, i) => (x ? i : -1)).filter((i) => i >= 0), rnd)) {
    const was = givens[i]; givens[i] = 0;
    if (solve(load(d), 2, undefined, 50000).count !== 1 || !grade(load(d), maxTier).tier) givens[i] = was;
  }
  const p = load(d);
  if (solve(p, 2).count !== 1) return null;
  const g = grade(p, maxTier);
  if (!g.tier) return null;
  return { d: { rows: R, cols: C, black: black.slice(), region: region.slice(), givens: givens.slice() }, sol, tier: g.tier, steps: g.steps };
}
