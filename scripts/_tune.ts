const [,, id, ms, ...cfgs] = process.argv;
(async () => {
  const m: any = await import(`../src/puzzles/${id}/generator`);
  const eng: any = await import(`../src/puzzles/${id}/engine`);
  for (const s of cfgs) {
    const { a, b = [] } = JSON.parse(s);
    const t0 = performance.now(); let k = 0, max = 0, bad = 0; const tiers: any = {}, steps: number[] = [], hard: number[] = [];
    while (performance.now() - t0 < +ms) {
      const t = performance.now(); const g = m.generate(...a, ++k * 7919, ...b); max = Math.max(max, performance.now() - t);
      if (!g) continue;
      const p = eng.load(g.d);
      if (!eng.isSolved(p, g.sol)) bad++;
      const start = eng.startState ? eng.startState(p) : p.givens ? Uint8Array.from(p.givens) : new Uint8Array(g.sol.length);
      for (let q = 0; q < 300; q++) { const d = eng.deductions(p, start); if (!d.length) break; for (const x of d[0].set) { if (g.sol[x.i] !== x.v) { bad += 1000; } start[x.i] = x.v; } }
      tiers[g.tier] = (tiers[g.tier] || 0) + 1; steps.push(g.steps); hard.push(g.hard);
    }
    const n = steps.length, md = (x: number[]) => x.sort((p, q) => p - q)[x.length >> 1];
    console.log(id, s, 'tries', k, 'ok', n, 'ms/ok', ((performance.now() - t0) / n).toFixed(0), 'max try', max.toFixed(0), 'tiers', JSON.stringify(tiers), 'steps', md(steps), 'hard', md(hard), 'BAD', bad);
  }
})();
