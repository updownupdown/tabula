/** Shapes and colours shared by the drawn boards: region outlines, map colouring, colour ramps. */

const f = (n: number) => +n.toFixed(2);

/**
 * The outline of a set of cells in a grid `cols` wide, pulled in by `inset` with corners rounded by
 * `rad`. Works for any shape, inside corners and holes included. Cells are `u` across, from (ox, oy).
 */
export function outline(cells: number[], cols: number, u: number, ox: number, oy: number, inset: number, rad: number): string {
  const has = new Set(cells);
  const on = (r: number, c: number) => c >= 0 && c < cols && r >= 0 && has.has(r * cols + c);
  // Each open side becomes an edge that keeps the shape on its right.
  type Edge = { x: number; y: number; dx: number; dy: number };
  const from = new Map<string, Edge[]>();
  const add = (x: number, y: number, dx: number, dy: number) => {
    const k = `${x},${y}`;
    if (!from.has(k)) from.set(k, []);
    from.get(k)!.push({ x, y, dx, dy });
  };
  for (const i of cells) {
    const r = Math.floor(i / cols), c = i % cols;
    if (!on(r - 1, c)) add(c, r, 1, 0);
    if (!on(r, c + 1)) add(c + 1, r, 0, 1);
    if (!on(r + 1, c)) add(c + 1, r + 1, -1, 0);
    if (!on(r, c - 1)) add(c, r + 1, 0, -1);
  }
  const take = (e: Edge) => {
    const k = `${e.x},${e.y}`, l = from.get(k)!;
    l.splice(l.indexOf(e), 1);
    if (!l.length) from.delete(k);
  };
  let d = '';
  while (from.size) {
    const first = from.values().next().value![0];
    const loop: Edge[] = [];
    for (let e: Edge | undefined = first; e; ) {
      loop.push(e);
      take(e);
      // Where two loops touch at a corner, turn right first, so each stays its own loop.
      const next: Edge[] = from.get(`${e.x + e.dx},${e.y + e.dy}`) ?? [];
      const { dx, dy }: Edge = e;
      e = next.find((n) => n.dx === -dy && n.dy === dx) ?? next.find((n) => n.dx === dx && n.dy === dy) ?? next[0];
    }
    const pts: { x: number; y: number; a: Edge; b: Edge }[] = [];
    loop.forEach((b, k) => {
      const a = loop[(k + loop.length - 1) % loop.length];
      if (a.dx === b.dx && a.dy === b.dy) return;
      pts.push({ x: ox + b.x * u - (a.dy + b.dy) * inset, y: oy + b.y * u + (a.dx + b.dx) * inset, a, b });
    });
    pts.forEach((p, k) => {
      const q = pts[(k + 1) % pts.length], o = pts[(k + pts.length - 1) % pts.length];
      const r = Math.min(rad, Math.hypot(p.x - q.x, p.y - q.y) / 2, Math.hypot(p.x - o.x, p.y - o.y) / 2);
      d += `${k ? 'L' : 'M'}${f(p.x - p.a.dx * r)} ${f(p.y - p.a.dy * r)}Q${f(p.x)} ${f(p.y)} ${f(p.x + p.b.dx * r)} ${f(p.y + p.b.dy * r)}`;
    });
    d += 'Z';
  }
  return d;
}

/**
 * A colour (0 to 3) for each region of a grid, so that regions sharing a side never match. Colours
 * the region with the fewest choices left first, which settles real boards almost without backing up.
 */
export function regionColours(region: ArrayLike<number>, cols: number, count: number): number[] {
  const near = Array.from({ length: count }, () => new Set<number>());
  for (let i = 0; i < region.length; i++) {
    for (const j of [(i + 1) % cols ? i + 1 : -1, i + cols]) {
      if (j < 0 || j >= region.length || region[i] === region[j]) continue;
      near[region[i]].add(region[j]);
      near[region[j]].add(region[i]);
    }
  }
  const col = new Array<number>(count).fill(-1);
  let tries = 0;
  const go = (left: number): boolean => {
    if (!left) return true;
    if (++tries > 20000) return false;
    let k = -1, best = -1;
    for (let q = 0; q < count; q++) {
      if (col[q] >= 0) continue;
      const seen = new Set([...near[q]].map((j) => col[j]).filter((c) => c >= 0)).size;
      if (seen * 100 + near[q].size > best) { best = seen * 100 + near[q].size; k = q; }
    }
    for (let q = 0; q < 4; q++) {
      const c = (q + k) % 4;
      if ([...near[k]].some((j) => col[j] === c)) continue;
      col[k] = c;
      if (go(left - 1)) return true;
      col[k] = -1;
    }
    return false;
  };
  go(count);
  return col.map((c, k) => (c < 0 ? k % 4 : c));
}

/** Between two hex colours, t from 0 to 1. */
export function mix(a: string, b: string, t: number) {
  const h = (s: string) => [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16));
  const x = h(a), y = h(b);
  return '#' + x.map((v, k) => Math.round(v + (y[k] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** A colour along evenly spaced stops, t from 0 to 1. */
export function ramp(stops: string[], t: number) {
  const at = Math.min(1, Math.max(0, t)) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(at));
  return mix(stops[k], stops[k + 1], at - k);
}

/** The same stream of numbers every time, for scattering decoration. */
export function scatter(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** A round pin of radius r with a tip reaching `tip` upwards, centred on the origin. */
export function pinPath(r: number, tip: number) {
  const s = Math.sqrt(1 - (r / tip) ** 2) * r, y = -(r * r) / tip;
  return `M0 ${f(-tip)}L${f(s)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(-s)} ${f(y)}Z`;
}

/** A closed, slightly lumpy ring, like a contour line on a map. */
export function contour(cx: number, cy: number, r: number, turn: number) {
  const n = 14;
  const p = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2, q = r * (1 + 0.13 * Math.sin(2 * a + turn) + 0.07 * Math.sin(3 * a - turn));
    return [cx + q * Math.cos(a), cy + q * Math.sin(a)];
  });
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let k = 0; k < n; k++) {
    const a = p[(k + n - 1) % n], b = p[k], c = p[(k + 1) % n], e = p[(k + 2) % n];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + 'Z';
}
