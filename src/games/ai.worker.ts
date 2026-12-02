import { assess, chooseMove } from './kit';
import { ENGINES } from './engines';

type Ask = { seq: number; id: string; s: unknown; level: number } | { seq: number; id: string; review: unknown[]; ms: number };

self.onmessage = (e: MessageEvent<Ask>) => {
  const x = e.data;
  if ('review' in x) {
    const vals = x.review.map((s) => assess(ENGINES[x.id], s, x.ms));
    (self as unknown as Worker).postMessage({ seq: x.seq, m: vals });
    return;
  }
  const m = chooseMove(ENGINES[x.id], x.s, x.level);
  (self as unknown as Worker).postMessage({ seq: x.seq, m });
};
