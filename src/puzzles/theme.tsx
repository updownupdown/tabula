/** Small drawing helpers shared by the themed boards. */

/**
 * A cell that joins its neighbours of the same kind: sides with a neighbour run to the
 * cell edge, open sides are inset, and a corner is rounded only where both its sides are open.
 */
export function joinedCell(x: number, y: number, s: number, j: { l: boolean; r: boolean; t: boolean; b: boolean }, inset: number, rad: number) {
  // Joined sides overlap a hair so neighbours show no seam.
  const x0 = x + (j.l ? -0.5 : inset), x1 = x + s - (j.r ? -0.5 : inset);
  const y0 = y + (j.t ? -0.5 : inset), y1 = y + s - (j.b ? -0.5 : inset);
  const tl = !j.l && !j.t ? rad : 0, tr = !j.r && !j.t ? rad : 0, br = !j.r && !j.b ? rad : 0, bl = !j.l && !j.b ? rad : 0;
  return `M${x0 + tl} ${y0}H${x1 - tr}${tr ? `Q${x1} ${y0} ${x1} ${y0 + tr}` : ''}V${y1 - br}${br ? `Q${x1} ${y1} ${x1 - br} ${y1}` : ''}H${x0 + bl}${bl ? `Q${x0} ${y1} ${x0} ${y1 - bl}` : ''}V${y0 + tl}${tl ? `Q${x0} ${y0} ${x0 + tl} ${y0}` : ''}Z`;
}

/** A grass tuft standing on (x, y), about 24k wide. */
export const tuftPath = (x: number, y: number, k: number) =>
  `M${x - 12 * k} ${y}q${3 * k} ${-16 * k} ${9 * k} ${-20 * k}q${-2 * k} ${9 * k} ${2 * k} ${20 * k}q${3 * k} ${-13 * k} ${9 * k} ${-17 * k}q${-3 * k} ${9 * k} ${-1 * k} ${17 * k}q${3 * k} ${-9 * k} ${8 * k} ${-11 * k}q${-3 * k} ${6 * k} ${-2 * k} ${11 * k}z`;

/** A small palm on a sandy cell, centred at (x, y) in a cell of size s. */
export function Palm({ x, y, s }: { x: number; y: number; s: number }) {
  const k = s / 100;
  const tx = x + 6 * k, ty = y - 26 * k;
  const leaf = (a: number, l: number) => {
    const r = (a * Math.PI) / 180, ex = tx + Math.cos(r) * l * k, ey = ty + Math.sin(r) * l * k;
    const mx = tx + Math.cos(r) * l * 0.5 * k, my = ty + Math.sin(r) * l * 0.5 * k - 9 * k;
    return `M${tx} ${ty}Q${mx} ${my} ${ex} ${ey}`;
  };
  return (
    <g>
      <ellipse cx={x} cy={y + 30 * k} rx={18 * k} ry={4 * k} fill="rgba(0,0,0,0.1)" />
      <path d={`M${x - 3 * k} ${y + 30 * k}Q${x + 2 * k} ${y} ${tx} ${ty}`} fill="none" stroke="var(--palm-trunk)" strokeWidth={6 * k} strokeLinecap="round" />
      <g fill="none" stroke="var(--palm-leaf)" strokeWidth={7 * k} strokeLinecap="round">
        {[[-160, 30], [-120, 26], [-60, 26], [-20, 30], [20, 22], [160, 24]].map(([a, l], i) => <path key={i} d={leaf(a, l)} />)}
      </g>
    </g>
  );
}

/**
 * Like joinedCell, but also clean at inside corners: where two joined sides meet and the
 * diagonal cell is not part of the shape, the corner is notched by the inset, so the
 * outline steps neatly round the bend instead of poking out.
 */
export function blobCell(x: number, y: number, s: number, j: { l: boolean; r: boolean; t: boolean; b: boolean }, diag: { tl: boolean; tr: boolean; br: boolean; bl: boolean }, inset: number, rad: number) {
  const e = 0.5;
  const x0 = x + (j.l ? -e : inset), x1 = x + s - (j.r ? -e : inset);
  const y0 = y + (j.t ? -e : inset), y1 = y + s - (j.b ? -e : inset);
  const tl = !j.l && !j.t ? rad : 0, tr = !j.r && !j.t ? rad : 0, br = !j.r && !j.b ? rad : 0, bl = !j.l && !j.b ? rad : 0;
  const nTL = j.l && j.t && !diag.tl, nTR = j.r && j.t && !diag.tr, nBR = j.r && j.b && !diag.br, nBL = j.l && j.b && !diag.bl;
  const xi0 = x + inset, xi1 = x + s - inset, yi0 = y + inset, yi1 = y + s - inset;
  let d = nTL ? `M${x0} ${yi0}H${xi0}V${y0}` : `M${x0 + tl} ${y0}`;
  d += nTR ? `H${xi1}V${yi0}H${x1}` : `H${x1 - tr}${tr ? `Q${x1} ${y0} ${x1} ${y0 + tr}` : ''}`;
  d += nBR ? `V${yi1}H${xi1}V${y1}` : `V${y1 - br}${br ? `Q${x1} ${y1} ${x1 - br} ${y1}` : ''}`;
  d += nBL ? `H${xi0}V${yi1}H${x0}` : `H${x0 + bl}${bl ? `Q${x0} ${y1} ${x0} ${y1 - bl}` : ''}`;
  d += nTL ? 'Z' : `V${y0 + tl}${tl ? `Q${x0} ${y0} ${x0 + tl} ${y0}` : ''}Z`;
  return d;
}

/** The pulsing ring round a cell a hint points at, on a steady white rim so it shows up on bricks and crops as well as on bare ground. */
export function HintRing({ x, y, s, inset = 2.5 }: { x: number; y: number; s: number; inset?: number }) {
  const at = { x: x + inset, y: y + inset, width: s - 2 * inset, height: s - 2 * inset, rx: s * 0.14, fill: 'none' };
  return (
    <g>
      <rect {...at} stroke="#fff" strokeOpacity={0.8} strokeWidth={5.5} />
      <rect {...at} className="hl" stroke="var(--accent)" strokeWidth={3} />
    </g>
  );
}

/**
 * Covers a cell that has just joined a bigger shape with the colour it had before, then clears, so
 * the shape seems to spread into it. Without animation (or in a still picture) it is not there.
 */
export function Cover({ x, y, s, fill, inset = 0, rx = 0 }: { x: number; y: number; s: number; fill: string; inset?: number; rx?: number }) {
  return <rect className="cover-out" x={x + inset} y={y + inset} width={s - 2 * inset} height={s - 2 * inset} rx={rx} fill={fill} opacity={0} pointerEvents="none" />;
}
