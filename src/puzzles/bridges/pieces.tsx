/** Bridges pieces: island plates and dashed ferry routes on a pale sea chart. */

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

/** An island: a rounded-square plate on the sea chart. Sand while open, blue when finished, rose with too many crossings. */
export function Island({ x, y, R, n, done = false, over = false, font }: { x: number; y: number; R: number; n?: number; done?: boolean; over?: boolean; font?: number; seed?: number }) {
  const k = over ? 'over' : done ? 'done' : 'open';
  return (
    <>
      <rect x={x - R} y={y - R} width={2 * R} height={2 * R} rx={R * 0.32} fill={`var(--br-${k})`} stroke={`var(--br-${k}-edge)`} strokeWidth={Math.max(1.5, R * 0.1)} style={{ transition: 'fill 260ms, stroke 260ms' }} />
      {n !== undefined && <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central" fontSize={font ?? R * 1.15} fontWeight={700}
        fill={`var(--br-${k}-ink)`} className="num" style={{ fontFamily: 'var(--font)', transition: 'fill 260ms' }}>{n}</text>}
    </>
  );
}

/** One ferry route from (x1,y1) to (x2,y2): a dashed navy line, as on a chart. w sets the scale. */
export function Plank({ x1, y1, x2, y2, w, wrong = false }: { x1: number; y1: number; x2: number; y2: number; w: number; wrong?: boolean }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--br-route)'} strokeWidth={Math.max(2.6, w * 0.3)} strokeDasharray={`${w * 0.7} ${w * 0.5}`} strokeLinecap="round" />;
}

/** A little wavelet for open water. */
export const wave = (x: number, y: number, s: number) => `M${x - s} ${y}q${s / 2} ${-s * 0.55} ${s} 0t${s} 0`;
