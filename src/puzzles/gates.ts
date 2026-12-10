/**
 * Shared drawing rules for puzzles whose line runs from cell to cell through
 * "doorways" in the sides cells share (Tracks, Detour).
 *
 * State layout, as in those puzzles: the first E values are edges between
 * neighbouring cells (TRACK = line through that doorway, WALL = doorway closed),
 * then one value per cell for its mark.
 *
 * The line never branches: laying a piece that would give a cell a third end
 * takes away one of its other pieces, the one that leaves the line most joined up.
 */

export const TRACK = 1, WALL = 2;

export interface Net {
  /** Number of edges; cell marks start at v[E]. */
  E: number;
  edge: [number, number][];
  around: number[][];
  /** Ends a cell has that can't be changed and aren't edges (an entrance stub). */
  stubs: (i: number) => number;
  /** A given piece of line: always on, never changed. */
  locked: (k: number) => boolean;
  /** A cell the line can't enter (a clue). */
  blocked: (i: number) => boolean;
}

export const other = (n: Net, k: number, i: number) => (n.edge[k][0] === i ? n.edge[k][1] : n.edge[k][0]);
export const edgeOf = (n: Net, a: number, b: number) => n.around[a].find((k) => other(n, k, a) === b) ?? -1;
export const on = (n: Net, v: ArrayLike<number>, k: number) => v[k] === TRACK || n.locked(k);
/** Line pieces at cell i, counting stubs. */
export const ends = (n: Net, v: ArrayLike<number>, i: number) => n.stubs(i) + n.around[i].filter((k) => on(n, v, k)).length;
/** Line pieces at cell i that the player laid (and so can take away). */
export const own = (n: Net, v: ArrayLike<number>, i: number) => n.around[i].filter((k) => v[k] === TRACK && !n.locked(k));

/**
 * How many cells of line lie beyond edge k, going away from cell i. A run that
 * reaches an entrance or exit, a given piece, or closes a loop counts as endless,
 * so it is the last to be taken apart.
 */
function reach(n: Net, v: ArrayLike<number>, k: number, i: number) {
  let prev = i, cur = other(n, k, i), len = 1;
  if (n.locked(k)) return Infinity;
  for (let guard = 0; guard < n.around.length; guard++) {
    if (n.stubs(cur)) return Infinity;
    const next = n.around[cur].find((e) => on(n, v, e) && other(n, e, cur) !== prev);
    if (next === undefined) break;
    if (n.locked(next)) return Infinity;
    prev = cur;
    cur = other(n, next, cur);
    if (cur === i) return Infinity; // a closed loop: keep it whole
    len++;
  }
  return len;
}

/** Cell i has more than two ends: take away the player's pieces that leave the line shortest, keeping `keep`. */
function unbranch(n: Net, v: Uint8Array, i: number, keep: number) {
  while (ends(n, v, i) > 2) {
    const drop = own(n, v, i).filter((k) => k !== keep).sort((a, b) => reach(n, v, a, i) - reach(n, v, b, i))[0];
    if (drop === undefined) return;
    v[drop] = 0;
  }
}

/** Lay line through edge k (clearing marks that say otherwise), keeping the line unbranched. */
export function lay(n: Net, v: Uint8Array, k: number, clearMark: (i: number) => void) {
  const [a, b] = n.edge[k];
  if (n.locked(k) || n.blocked(a) || n.blocked(b)) return false;
  const was = v.slice();
  v[k] = TRACK;
  for (const i of [a, b]) unbranch(n, v, i, k);
  // A cell full of given line can't take another piece.
  if (ends(n, v, a) > 2 || ends(n, v, b) > 2) { v.set(was); return false; }
  clearMark(a);
  clearMark(b);
  return true;
}

/**
 * Put line in cell i, joined to the neighbours whose line has a free end (at
 * most two, longest line first). Returns false when there's nothing to join.
 */
export function join(n: Net, v: Uint8Array, i: number, clearMark: (i: number) => void, open: (j: number) => boolean) {
  const room = 2 - ends(n, v, i);
  if (room <= 0 || n.blocked(i)) return false;
  const ways = n.around[i]
    .filter((k) => !v[k] && !n.locked(k))
    .map((k) => ({ k, j: other(n, k, i) }))
    .filter(({ j }) => !n.blocked(j) && open(j) && ends(n, v, j) > 0 && ends(n, v, j) < 2)
    .sort((x, y) => reach(n, v, y.k, i) - reach(n, v, x.k, i))
    .slice(0, room);
  for (const { k } of ways) lay(n, v, k, clearMark);
  return ways.length > 0;
}

/** Pieces of line, as groups of edges; each group is one run of joined-up line. */
export function runs(n: Net, v: ArrayLike<number>) {
  const up = n.around.map((_, i) => i);
  const find = (x: number): number => (up[x] === x ? x : (up[x] = find(up[x])));
  n.edge.forEach(([a, b], k) => { if (on(n, v, k)) up[find(a)] = find(b); });
  const byRoot = new Map<number, number[]>();
  n.edge.forEach(([a], k) => { if (on(n, v, k)) { const r = find(a); byRoot.set(r, [...(byRoot.get(r) ?? []), k]); } });
  return { groups: [...byRoot.values()], root: (i: number) => find(i) };
}

/**
 * Edges in runs that aren't joined to the main line, shown paler so a broken
 * line is easy to see. `main` picks the cells whose run counts as the line (the
 * entrance and exit); without it, the longest run does.
 */
export function isolated(n: Net, v: ArrayLike<number>, main?: number[]) {
  const { groups, root } = runs(n, v);
  const keep = new Set<number>();
  if (main) main.forEach((i) => keep.add(root(i)));
  else if (groups.length) keep.add(root(n.edge[groups.reduce((a, g) => (g.length > a.length ? g : a))[0]][0]));
  const out = new Set<number>();
  for (const g of groups) if (!keep.has(root(n.edge[g[0]][0]))) g.forEach((k) => out.add(k));
  return out;
}

/** Where a press lands in a cell: the middle, or the doorway on one side (0 up, 1 right, 2 down, 3 left). */
export function zone(fx: number, fy: number) {
  if (Math.max(Math.abs(fx), Math.abs(fy)) < 0.27) return -1;
  return Math.abs(fx) > Math.abs(fy) ? (fx > 0 ? 1 : 3) : (fy > 0 ? 2 : 0);
}
