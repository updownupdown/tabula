/** The twelve ways to join five squares. Piece k is SHAPES[k - 1]. */
export type Cells = [number, number][];
const RAW: [string, string][] = [
  ['F', '.##/##./.#.'], ['I', '#####'], ['L', '####/#...'], ['N', '##../.###'], ['P', '##/##/#.'], ['T', '###/.#./.#.'],
  ['U', '#.#/###'], ['V', '#../#../###'], ['W', '#../##./.##'], ['X', '.#./###/.#.'], ['Y', '####/.#..'], ['Z', '##./.#./.##'],
];
export const NAMES = RAW.map(([n]) => n);
const parse = (s: string): Cells => s.split('/').flatMap((row, r) => [...row].map((ch, c) => [r, c, ch] as const).filter((x) => x[2] === '#').map(([a, b]) => [a, b] as [number, number]));
export const normal = (cells: Cells): Cells => {
  const r0 = Math.min(...cells.map((x) => x[0])), c0 = Math.min(...cells.map((x) => x[1]));
  return cells.map(([r, c]) => [r - r0, c - c0] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
export const turned = (cells: Cells) => normal(cells.map(([r, c]) => [c, -r]));
export const flipped = (cells: Cells) => normal(cells.map(([r, c]) => [r, -c]));
export const SHAPES: Cells[] = RAW.map(([, s]) => normal(parse(s)));
/** Every different way each piece can lie. */
export const LIES: Cells[][] = SHAPES.map((s) => {
  const seen = new Map<string, Cells>();
  let c = s;
  for (let f = 0; f < 2; f++) { for (let k = 0; k < 4; k++) { c = turned(c); seen.set(JSON.stringify(c), c); } c = flipped(c); }
  return [...seen.values()];
});
