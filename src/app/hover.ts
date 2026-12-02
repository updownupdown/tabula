/**
 * Hover outline for boards, on devices with a mouse only. Works on any board
 * without board-specific code: it finds the board's cells (the most common
 * square size among its SVG rects, or Tents' grid cells) and outlines the one
 * under the pointer. Boards drawn on lines and edges opt out.
 */
const fine = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;

type Box = { x: number; y: number; w: number; h: number };

function svgCells(svg: SVGSVGElement): Box[] {
  const groups = new Map<number, Box[]>();
  for (const r of Array.from(svg.querySelectorAll('rect'))) {
    const w = +(r.getAttribute('width') ?? 0), h = +(r.getAttribute('height') ?? 0);
    if (!w || Math.abs(w - h) > 1 || w < 14) continue;
    // Skip rects inside transformed groups: their numbers aren't board positions.
    if (r.closest('[transform]') && r.closest('[transform]') !== svg) continue;
    const x = +(r.getAttribute('x') ?? 0), y = +(r.getAttribute('y') ?? 0);
    const k = Math.round(w);
    const list = groups.get(k) ?? [];
    list.push({ x, y, w, h });
    groups.set(k, list);
  }
  let best: Box[] = [];
  for (const g of groups.values()) if (g.length > best.length) best = g;
  if (best.length < 4) return [];
  const seen = new Set<string>();
  return best.filter((b) => { const key = `${Math.round(b.x)},${Math.round(b.y)}`; if (seen.has(key)) return false; seen.add(key); return true; });
}

export function makeHover(host: HTMLElement, optOut: boolean) {
  if (!fine() || optOut) return { move: () => {}, hide: () => {} };
  const ring = document.createElement('div');
  ring.className = 'hover-ring';
  ring.setAttribute('aria-hidden', 'true');
  host.appendChild(ring);
  const hide = () => { ring.style.opacity = '0'; };
  const move = (e: PointerEvent | React.PointerEvent) => {
    const hostR = host.getBoundingClientRect();
    const svg = host.querySelector('svg.pz-svg') as SVGSVGElement | null;
    let hit: DOMRect | null = null;
    if (svg) {
      const r = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      const sx = r.width / (vb?.width || r.width), sy = r.height / (vb?.height || r.height);
      const px = (e.clientX - r.left) / sx + (vb?.x ?? 0), py = (e.clientY - r.top) / sy + (vb?.y ?? 0);
      // A board can name its grid outright: data-grid="x,y,cell,cols,rows" in its own units.
      const g = svg.dataset.grid?.split(',').map(Number);
      let b: Box | undefined;
      if (g && g.length === 5) {
        const [gx, gy, c, cols, rows] = g;
        const ci = Math.floor((px - gx) / c), ri = Math.floor((py - gy) / c);
        if (ci >= 0 && ri >= 0 && ci < cols && ri < rows) b = { x: gx + ci * c, y: gy + ri * c, w: c, h: c };
      } else b = svgCells(svg).find((c) => px >= c.x && px < c.x + c.w && py >= c.y && py < c.y + c.h);
      if (b) hit = new DOMRect(r.left + (b.x - (vb?.x ?? 0)) * sx, r.top + (b.y - (vb?.y ?? 0)) * sy, b.w * sx, b.h * sy);
    } else {
      const cell = (e.target as Element | null)?.closest?.('.cell');
      if (cell && host.contains(cell)) hit = cell.getBoundingClientRect();
    }
    if (!hit) return hide();
    ring.style.opacity = '1';
    ring.style.transform = `translate(${hit.left - hostR.left}px, ${hit.top - hostR.top}px)`;
    ring.style.width = `${hit.width}px`;
    ring.style.height = `${hit.height}px`;
  };
  return { move, hide };
}

/** The on-screen size of a board's cells, in CSS pixels, or null if it can't tell. */
export function cellPx(host: HTMLElement): number | null {
  const svg = host.querySelector('svg.pz-svg') as SVGSVGElement | null;
  if (!svg) return null;
  const r = svg.getBoundingClientRect();
  const vbw = svg.viewBox.baseVal?.width || r.width;
  const g = svg.dataset.grid?.split(',').map(Number);
  const c = g && g.length === 5 ? g[2] : svgCells(svg)[0]?.w;
  return c ? (c * r.width) / vbw : null;
}
