/** Bridges pieces: rounded sand islands and plank bridges over a teal sea. */

/** A smooth, slightly irregular closed shape around (x, y): every island has its own coastline. */
export function blob(x: number, y: number, R: number, seed: number, wob = 0.055) {
  const N = 12;
  const pts = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2;
    const r = R * (1 + wob * Math.sin(a * 3 + seed * 1.7) + wob * 0.6 * Math.sin(a * 5 + seed * 2.9));
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
  const mid = (i: number) => { const p = pts[i % N], q = pts[(i + 1) % N]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
  let d = `M${mid(0)[0].toFixed(1)} ${mid(0)[1].toFixed(1)}`;
  for (let i = 1; i <= N; i++) { const p = pts[i % N], m = mid(i); d += `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`; }
  return d + 'Z';
}

/** An island: a rounded square of sand, bigger and greener the more bridges it takes. */
export function Island({ x, y, R, n, done = false, over = false, font }: { x: number; y: number; R: number; n?: number; done?: boolean; over?: boolean; font?: number; seed?: number }) {
  const tier = n === undefined ? 1 : n >= 5 ? 2 : n >= 3 ? 1 : 0;
  const h = R * [1.11, 1.25, 1.39][tier], rr = R * 0.5, k = over ? 'over' : done ? 'done' : 'open';
  return (
    <>
      <rect x={x - h + R * 0.04} y={y - h + R * 0.12} width={h * 2} height={h * 2} rx={rr} fill="var(--br-shadow)" />
      <rect x={x - h} y={y - h} width={h * 2} height={h * 2} rx={rr} fill="var(--br-sand)" />
      {tier > 0 && <rect x={x - h + R * 0.15} y={y - h + R * 0.15} width={h * 2 - R * 0.3} height={h * 2 - R * 0.3} rx={rr * 0.75} fill={tier === 2 ? 'var(--br-grass-2)' : 'var(--br-grass)'} />}
      {over && <rect x={x - h - 2} y={y - h - 2} width={h * 2 + 4} height={h * 2 + 4} rx={rr + 2} fill="none" stroke="var(--error)" strokeWidth={2.6} />}
      {done && <><path d={`M${x + h - R * 0.2} ${y - h + 2}v${-R * 0.5}`} stroke="var(--br-open-ink)" strokeWidth={1.2} /><path d={`M${x + h - R * 0.2} ${y - h + 2 - R * 0.5}l${R * 0.4} ${R * 0.14}l${-R * 0.4} ${R * 0.14}z`} fill="var(--br-flag)" /></>}
      {n !== undefined && <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={font ?? R * 1.5} fontWeight={800}
        fill={`var(--br-${k}-ink)`} className="num" style={{ fontFamily: 'var(--font)', transition: 'fill 260ms' }}>{n}</text>}
    </>
  );
}

/** One bridge from (x1,y1) to (x2,y2): wooden planks between two rope rails. width sets its breadth; otherwise w sets the scale. */
export function Plank({ x1, y1, x2, y2, w, width, wrong = false }: { x1: number; y1: number; x2: number; y2: number; w: number; width?: number; wrong?: boolean }) {
  const ww = width ?? Math.max(3.5, w * 0.38), flat = Math.abs(y1 - y2) < Math.abs(x1 - x2), o = ww / 2 + 0.6;
  const [ox, oy] = flat ? [0, o] : [o, 0];
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--br-shadow)" strokeWidth={ww + 2} transform={flat ? 'translate(0 2.5)' : 'translate(2 1)'} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--br-wood-dark)'} strokeWidth={ww + 2} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--br-wood)'} strokeWidth={ww} strokeDasharray="3.6 1.3" />
      <line x1={x1 - ox} y1={y1 - oy} x2={x2 - ox} y2={y2 - oy} stroke="var(--br-rope)" strokeWidth={1.1} />
      <line x1={x1 + ox} y1={y1 + oy} x2={x2 + ox} y2={y2 + oy} stroke="var(--br-rope)" strokeWidth={1.1} />
    </g>
  );
}

/** A little wavelet for open water. */
export const wave = (x: number, y: number, s: number) => `M${x - s} ${y}q${s / 2} ${-s * 0.55} ${s} 0t${s} 0`;
