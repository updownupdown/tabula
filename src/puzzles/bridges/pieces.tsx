/** Bridges pieces, as on a navigator's chart: round islands, the shallows round them, and routes ruled in red. */

/** The shallow water round an island, in two depths. Drawn under every route and island. */
export const Shallows = ({ x, y, R, deep }: { x: number; y: number; R: number; deep: boolean }) =>
  <circle cx={x} cy={y} r={R * (deep ? 1.75 : 1.42)} fill={deep ? 'var(--br-shoal)' : 'var(--br-shallow)'} />;

/** An island: cream while it needs more bridges, filled navy with just enough, red with too many. */
export function Island({ x, y, R, n, done = false, over = false }: { x: number; y: number; R: number; n?: number; done?: boolean; over?: boolean }) {
  const k = over ? 'over' : done ? 'done' : 'open';
  return (
    <>
      <circle cx={x} cy={y} r={R} fill={`var(--br-${k})`} stroke={`var(--br-${k}-edge)`} strokeWidth={Math.max(1.8, R * 0.137)} style={{ transition: 'fill 260ms, stroke 260ms' }} />
      {n !== undefined && <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={R * 1.32} fontWeight={750}
        fill={`var(--br-${k}-ink)`} className="num" style={{ fontFamily: 'var(--font)', transition: 'fill 260ms' }}>{n}</text>}
    </>
  );
}

/** One bridge from (x1,y1) to (x2,y2), ruled as a red route. */
export const Route = ({ x1, y1, x2, y2, w, wrong = false }: { x1: number; y1: number; x2: number; y2: number; w: number; wrong?: boolean }) => (
  <g>
    {wrong && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--error)" strokeOpacity={0.3} strokeWidth={w * 2.6} />}
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={wrong ? 'var(--error)' : 'var(--br-route)'} strokeWidth={w} strokeDasharray={wrong ? `${w * 1.6} ${w}` : undefined} />
  </g>
);
