/**
 * Shared solving for puzzles where a set of pieces must cover every cell
 * exactly once (Packing, Winds, Twins). Each possible piece is an option;
 * options may belong to a group, of which exactly one is used.
 */
import type { Trial } from './ladder';

export interface Opt { cells: number[]; group: number }
export interface Cover {
  /** Cells that must be covered. */
  cells: number[];
  opts: Opt[];
  byCell: number[][];
  byGroup: number[][];
}
/** Live options, with running counts per cell and per group. */
export interface Live { on: Uint8Array; cell: Int32Array; group: Int32Array }

export function makeCover(n: number, cells: number[], opts: Opt[], groups: number): Cover {
  const byCell: number[][] = Array.from({ length: n }, () => []), byGroup: number[][] = Array.from({ length: groups }, () => []);
  opts.forEach((o, k) => { for (const i of o.cells) byCell[i].push(k); if (o.group >= 0) byGroup[o.group].push(k); });
  return { cells, opts, byCell, byGroup };
}

export function live(cv: Cover, ok: (o: Opt, k: number) => boolean): Live {
  const c: Live = { on: new Uint8Array(cv.opts.length), cell: new Int32Array(cv.byCell.length), group: new Int32Array(cv.byGroup.length) };
  cv.opts.forEach((o, k) => {
    if (!ok(o, k)) return;
    c.on[k] = 1;
    for (const i of o.cells) c.cell[i]++;
    if (o.group >= 0) c.group[o.group]++;
  });
  return c;
}
export const copyLive = (c: Live): Live => ({ on: c.on.slice(), cell: c.cell.slice(), group: c.group.slice() });

export function drop(cv: Cover, c: Live, k: number): boolean {
  if (!c.on[k]) return false;
  const o = cv.opts[k];
  c.on[k] = 0;
  for (const i of o.cells) c.cell[i]--;
  if (o.group >= 0) c.group[o.group]--;
  return true;
}

/** Use option k: everything that shares a cell or its group goes. */
export function take(cv: Cover, c: Live, k: number): boolean {
  const o = cv.opts[k];
  let hit = false;
  for (const i of o.cells) if (c.cell[i] > 1) for (const j of cv.byCell[i]) if (j !== k && drop(cv, c, j)) hit = true;
  if (o.group >= 0 && c.group[o.group] > 1) for (const j of cv.byGroup[o.group]) if (j !== k && drop(cv, c, j)) hit = true;
  return hit;
}

export const brokenCover = (cv: Cover, c: Live) => cv.cells.some((i) => !c.cell[i]) || c.group.some((x) => !x);
export const liveAt = (cv: Cover, c: Live, i: number) => cv.byCell[i].filter((k) => c.on[k]);
export const liveIn = (cv: Cover, c: Live, g: number) => cv.byGroup[g].filter((k) => c.on[k]);

/** A cell only one option can cover. */
export function onlyCell(cv: Cover, c: Live) {
  let hit = false;
  for (const i of cv.cells) if (c.cell[i] === 1 && take(cv, c, cv.byCell[i].find((k) => c.on[k])!)) hit = true;
  return hit;
}
/** A group with one option left. */
export function onlyGroup(cv: Cover, c: Live) {
  let hit = false;
  for (let g = 0; g < c.group.length; g++) if (c.group[g] === 1 && take(cv, c, cv.byGroup[g].find((k) => c.on[k])!)) hit = true;
  return hit;
}
/** Cells only one group can cover: that group must. */
export function onlyOwner(cv: Cover, c: Live) {
  for (const i of cv.cells) {
    const ks = liveAt(cv, c, i), g = cv.opts[ks[0]]?.group;
    if (g === undefined || g < 0 || !ks.every((k) => cv.opts[k].group === g) || ks.length === c.group[g]) continue;
    const keep = new Set(ks);
    let hit = false;
    for (const k of cv.byGroup[g]) if (!keep.has(k) && drop(cv, c, k)) hit = true;
    if (hit) return true;
  }
  return false;
}
/** Every option of a group covers a cell, so no other group can. */
export function shared(cv: Cover, c: Live) {
  for (let g = 0; g < c.group.length; g++) {
    if (!c.group[g]) continue;
    const ks = liveIn(cv, c, g);
    let hit = false;
    for (const i of cv.opts[ks[0]].cells) {
      if (c.cell[i] === ks.length || !ks.every((k) => cv.opts[k].cells.includes(i))) continue;
      for (const k of cv.byCell[i]) if (cv.opts[k].group !== g && drop(cv, c, k)) hit = true;
    }
    if (hit) return true;
  }
  return false;
}
/** Whatever covers cell a also covers cell b, so nothing else may cover b. */
export function together(cv: Cover, c: Live) {
  for (const a of cv.cells) {
    if (c.cell[a] > 60) continue;
    const ks = liveAt(cv, c, a);
    let common = cv.opts[ks[0]]?.cells ?? [];
    for (const k of ks) { common = common.filter((x) => cv.opts[k].cells.includes(x)); if (common.length < 2) break; }
    let hit = false;
    for (const b of common) if (b !== a && c.cell[b] > ks.length) for (const k of cv.byCell[b]) if (c.on[k] && !ks.includes(k) && drop(cv, c, k)) hit = true;
    if (hit) return true;
  }
  return false;
}
/** An option that would leave some cell, or some group, with nothing. */
export function leavesGap(cv: Cover, c: Live) {
  let hit = false;
  const cell = new Int32Array(c.cell.length), group = new Int32Array(c.group.length), mark = new Int32Array(cv.opts.length).fill(-1);
  for (let k = 0; k < cv.opts.length; k++) {
    if (!c.on[k]) continue;
    cell.set(c.cell); group.set(c.group);
    const o = cv.opts[k];
    let bad = false;
    const lose = (j: number) => {
      if (j === k || !c.on[j] || mark[j] === k) return;
      mark[j] = k;
      for (const i of cv.opts[j].cells) if (!--cell[i]) bad = true;
      const g = cv.opts[j].group;
      if (g >= 0 && g !== o.group && !--group[g]) bad = true;
    };
    for (const i of o.cells) { for (const j of cv.byCell[i]) lose(j); if (bad) break; }
    if (!bad && o.group >= 0) for (const j of cv.byGroup[o.group]) lose(j);
    if (bad && drop(cv, c, k)) hit = true;
  }
  return hit;
}
/** Things to try, fewest choices first. */
export function coverTrials(cv: Cover, c: Live): Trial<Live>[] {
  const seen = new Set<number>(), out: Trial<Live>[] = [];
  const cells = cv.cells.filter((i) => c.cell[i] > 1).sort((a, b) => c.cell[a] - c.cell[b]);
  for (const i of cells) for (const k of liveAt(cv, c, i)) {
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ take: (t) => { take(cv, t, k); }, drop: (t) => { drop(cv, t, k); } });
  }
  return out;
}

/** Count whole coverings, up to limit; -1 if it gave up. Plain search, independent of the hints. */
export function countCovers(cv: Cover, limit = 2, maxNodes = 200000): { count: number; first?: number[] } {
  const c = live(cv, () => true), chosen: number[] = [];
  const cellDone = new Uint8Array(cv.byCell.length), groupDone = new Uint8Array(cv.byGroup.length);
  let count = 0, nodes = 0, first: number[] | undefined;
  const rec = () => {
    if (count >= limit || ++nodes > maxNodes) return;
    let best: number[] | null = null, n = Infinity;
    for (const i of cv.cells) if (!cellDone[i] && c.cell[i] < n) { n = c.cell[i]; best = cv.byCell[i]; }
    for (let g = 0; g < cv.byGroup.length; g++) if (!groupDone[g] && c.group[g] < n) { n = c.group[g]; best = cv.byGroup[g]; }
    if (!best) { count++; first ??= chosen.slice(); return; }
    if (!n) return;
    for (const k of best.filter((x) => c.on[x])) {
      const o = cv.opts[k], gone: number[] = [];
      const kill = (j: number) => { if (c.on[j] && drop(cv, c, j)) gone.push(j); };
      for (const i of o.cells) { cellDone[i] = 1; cv.byCell[i].forEach(kill); }
      if (o.group >= 0) { groupDone[o.group] = 1; cv.byGroup[o.group].forEach(kill); }
      chosen.push(k);
      rec();
      chosen.pop();
      for (const i of o.cells) cellDone[i] = 0;
      if (o.group >= 0) groupDone[o.group] = 0;
      for (const j of gone) { const q = cv.opts[j]; c.on[j] = 1; for (const i of q.cells) c.cell[i]++; if (q.group >= 0) c.group[q.group]++; }
      if (count >= limit || nodes > maxNodes) return;
    }
  };
  rec();
  return { count: nodes > maxNodes && count < limit ? -1 : count, first };
}
