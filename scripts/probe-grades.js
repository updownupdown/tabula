import { generate } from '../src/engine/tents/generator';
const size = Number(process.argv[2] ?? 12), dens = Number(process.argv[3] ?? 0.2), n = Number(process.argv[4] ?? 300);
const c = {};
const t0 = Date.now();
for (let s = 1; s <= n; s++) {
    const g = generate(size, size, 9_000_001 + s * 7919, dens);
    if (g)
        c[g.grade] = (c[g.grade] ?? 0) + 1;
}
console.log(size, dens, JSON.stringify(c), ((Date.now() - t0) / n).toFixed(0) + 'ms each');
