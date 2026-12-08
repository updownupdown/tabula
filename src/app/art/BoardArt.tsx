import { useEffect, useState } from 'react';

/**
 * Header art and thumbnails cut from each item's real board (made by
 * scripts/make-art.tsx), so the picture on a card or header always looks like
 * the board you play on. The boards arrive in their own file, fetched as the
 * app opens.
 */
type Boards = Record<string, { vb: string; svg: string; focus?: number[] }>;

let boards: Boards | null = null;
const loading = import('./boards.json').then((m) => { boards = m.default as Boards; return boards; });

function useBoards() {
  const [b, setB] = useState(boards);
  useEffect(() => { if (!b) loading.then(setB); }, [b]);
  return b;
}

export const hasBoardArt = (id: string) => id !== 'tents';


export function BoardArt({ id, thumb, bg }: { id: string; thumb?: boolean; bg: string }) {
  const all = useBoards();
  const b = all?.[id];
  const [x0, y0, w, h] = (b?.vb ?? '0 0 340 340').split(/[\s,]+/).map(Number);
  if (thumb) {
    // A close-up of part of the board, filling the square.
    const side = Math.min(w, h);
    // The square with the most going on (picked by scripts/pick-focus.cjs).
    const [fx, fy] = b?.focus ?? [0.5, 0.5];
    const s = side * 0.44;
    return (
      <svg className="board-thumb" viewBox={`${x0 + w * fx - s / 2} ${y0 + h * fy - s / 2} ${s} ${s}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect x={x0 - 1000} y={y0 - 1000} width={w + 2000} height={h + 2000} fill={bg} />
        {b && <g dangerouslySetInnerHTML={{ __html: b.svg }} />}
      </svg>
    );
  }
  // The header: a close-up of the board, wider than the frame, centred in the space above the title.
  const W = 366, H = 300;
  const scale = 372 / w;
  const fx = 0.5, fy = Math.min(0.7, Math.max(0.3, b?.focus?.[1] ?? 0.5));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width={W} height={H} fill={bg} />
      {b && (
        <g transform={`translate(${W / 2} 92) scale(${scale}) translate(${-x0 - w * fx} ${-y0 - h * fy})`}>
          <g dangerouslySetInnerHTML={{ __html: b.svg }} />
        </g>
      )}
    </svg>
  );
}
