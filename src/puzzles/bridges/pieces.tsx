/** Bridges pieces: sandy islands with a grassy top in shallow water, and plank bridges with rails. */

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

export function Island({ x, y, R, n, done = false, over = false, font, seed = 0 }: { x: number; y: number; R: number; n?: number; done?: boolean; over?: boolean; font?: number; seed?: number }) {
  return (
    <>
      <path d={blob(x, y + R * 0.16, R * 1.17, seed + 3, 0.05)} fill="var(--bridges-foam)" />
      <path d={blob(x, y + R * 0.13, R, seed)} fill="var(--bridges-sand-2)" />
      <path d={blob(x, y, R, seed)} fill="var(--bridges-sand)" stroke={over ? 'var(--error)' : 'none'} strokeWidth={over ? Math.max(2, R * 0.12) : 0} />
      <path d={blob(x, y - R * 0.06, R * 0.76, seed + 1, 0.045)} fill={done ? 'var(--bridges-grass-done)' : 'var(--bridges-grass)'} style={{ transition: 'fill 260ms' }} />
      {n !== undefined && <text x={x} y={y - R * 0.03} textAnchor="middle" dominantBaseline="central" fontSize={font ?? R * 1.1} fontWeight={650}
        fill={over ? 'var(--error)' : done ? '#fff' : 'var(--ink)'} className="num" style={{ fontFamily: 'var(--font)' }}>{n}</text>}
    </>
  );
}

/** One plank bridge from (x1,y1) to (x2,y2), w wide. */
export function Plank({ x1, y1, x2, y2, w, wrong = false }: { x1: number; y1: number; x2: number; y2: number; w: number; wrong?: boolean }) {
  const horiz = y1 === y2;
  const nx = horiz ? 0 : w / 2, ny = horiz ? w / 2 : 0;
  const wood = wrong ? 'var(--error)' : 'var(--bridges-wood)';
  const rail = wrong ? 'var(--error)' : 'var(--bridges-wood-2)';
  const rw = Math.max(1, w * 0.16);
  return (
    <>
      <line x1={x1} y1={y1 + w * 0.42} x2={x2} y2={y2 + w * 0.42} stroke="var(--bridges-shadow)" strokeWidth={w} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={rail} strokeOpacity={0.7} strokeWidth={w} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={wood} strokeWidth={w} strokeDasharray={`${w * 0.52} ${w * 0.1}`} />
      <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke={rail} strokeWidth={rw} />
      <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke={rail} strokeWidth={rw} />
    </>
  );
}

/** A little wavelet for open water. */
export const wave = (x: number, y: number, s: number) => `M${x - s} ${y}q${s / 2} ${-s * 0.55} ${s} 0t${s} 0`;
