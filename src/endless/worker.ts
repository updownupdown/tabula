/// <reference lib="webworker" />
import { makeFresh } from './make';

/** Makes Endless puzzles off the main thread, one request at a time. */
self.onmessage = async (ev: MessageEvent<{ id: number; type: string; grade: number; seed: number; quick: boolean }>) => {
  const { id, type, grade, seed, quick } = ev.data;
  try {
    const t0 = performance.now();
    const fresh = await makeFresh(type, grade, seed, quick);
    (self as unknown as Worker).postMessage({ id, fresh, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) });
  }
};
