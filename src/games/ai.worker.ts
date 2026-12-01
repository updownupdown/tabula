import { chooseMove } from './kit';
import { ENGINES } from './engines';

self.onmessage = (e: MessageEvent<{ seq: number; id: string; s: unknown; level: number }>) => {
  const { seq, id, s, level } = e.data;
  const m = chooseMove(ENGINES[id], s, level);
  (self as unknown as Worker).postMessage({ seq, m });
};
