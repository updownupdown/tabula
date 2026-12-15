/** Bridges pieces: round island marks and inked routes on a navigator's sea chart. */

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

/** An island: a round chart mark with a soft shadow. Cream while open, harbour blue when finished, rose with too many crossings. */
export function Island({ x, y, R, n, done = false, over = false, font }: { x: number; y: number; R: number; n?: number; done?: boolean; over?: boolean; font?: number; seed?: number }) {
  const k = over ? 'over' : done ? 'done' : 'open';
  return (
    <>
      <circle cx={x} cy={y + Math.max(1, R * 0.07)} r={R} fill="var(--br-shadow)" />
      <circle cx={x} cy={y} r={R} fill={`var(--br-${k})`} stroke={`var(--br-${k}-edge)`} strokeWidth={Math.max(1.3, R * 0.08)} style={{ transition: 'fill 260ms, stroke 260ms' }} />
      {n !== undefined && <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={font ?? R * 1.12} fontWeight={600}
        fill={`var(--br-${k}-ink)`} className="num" style={{ fontFamily: 'var(--font)', transition: 'fill 260ms' }}>{n}</text>}
    </>
  );
}

/** One route from (x1,y1) to (x2,y2): a crisp ink line, as on a chart. w sets the scale. */
export function Plank({ x1, y1, x2, y2, w, wrong = false }: { x1: number; y1: number; x2: number; y2: number; w: number; wrong?: boolean }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--br-route)'} strokeWidth={Math.max(2.2, w * 0.24)} strokeLinecap="round" />;
}

/** Faint depth rings round an island; they breathe slowly. */
export function Depth({ x, y, R, delay = 0 }: { x: number; y: number; R: number; delay?: number }) {
  return (
    <g className="br-depth" style={{ animationDelay: `${delay}ms` }} fill="none" stroke="var(--br-ring)" strokeWidth={1}>
      <circle cx={x} cy={y} r={R * 1.55} strokeOpacity={0.4} />
      <circle cx={x} cy={y} r={R * 2.05} strokeOpacity={0.2} />
    </g>
  );
}

/** A little wavelet for open water. */
export const wave = (x: number, y: number, s: number) => `M${x - s} ${y}q${s / 2} ${-s * 0.55} ${s} 0t${s} 0`;
