import { Grass, Tent, Tree } from '../icons';
import { HowTo, Pair, Scene } from '../HowTo';

/** Tree "T", tent "^", grass "g". */
const draw = (ch: string, s: number) => {
  const at = (n: React.ReactNode, k: number) => <g transform={`translate(${(s * (1 - k)) / 2} ${(s * (1 - k)) / 2})`}>{n}</g>;
  if (ch === 'T') return at(<Tree size={s * 0.84} />, 0.84);
  if (ch === '^') return at(<Tent size={s * 0.8} />, 0.8);
  if (ch === 'g') return at(<Grass size={s * 0.66} />, 0.66);
  return null;
};
const fill = (ch: string) => (ch === 'g' ? 'var(--tents-grass)' : undefined);

export function TentsRules() {
  return (
    <HowTo
      goal="Pitch a tent beside every tree so every row and column has its count of tents, and no two tents touch."
      style={{ ['--accent' as string]: 'var(--tents)', ['--accent-tint' as string]: 'var(--tents-tint)', ['--accent-ink' as string]: 'var(--tents-ink)' }}
      rules={[
        {
          show: <Pair good={<Scene cell={34} draw={draw} frames={['.../.T^/...']} />} bad={<Scene cell={34} draw={draw} frames={[{ g: '..^/.T./...', m: '..r/.../...' }]} />} />,
          text: 'Every tree gets its own tent, right above, below, left or right of it. Never diagonally. A tent belongs to one tree, so there are as many tents as trees, even where a tent sits beside two trees.',
        },
        {
          show: <Pair good={<Scene cell={30} draw={draw} frames={['^.^./T.T./....']} />} bad={<Scene cell={30} draw={draw} frames={[{ g: '^.../T^../.T..', m: 'r.../.r../....' }]} />} />,
          text: 'Tents never touch each other, not even at a corner.',
        },
        {
          show: <Scene cell={34} draw={draw} top={[1, 0, 1]} left={[1, 0, 1]}
            clue={(_side, k, f) => (k === 1 || (k === 0 && f >= 1) || (k === 2 && f >= 2) ? 'var(--done)' : undefined)}
            frames={['.T./.../.T.', '^T./.../.T.', '^T./.../.T^']} />,
          text: 'A number counts the tents in its row or column.',
        },
        {
          show: <Scene cell={34} draw={draw} fill={fill} left={[1, 0, 1]} step={700} frames={['.T./.../.T.', '.T./g../.T.', '.T./gg./.T.', '.T./ggg/.T.']} />,
          text: 'Mark cells you know are empty as grass. Here the 0 row is all grass.',
        },
      ]}
      controls={[
        ['tap', <>Tent, then grass, then empty</>],
        ['hold', 'Grass (or clear it)'],
        ['drag', 'Paint grass. Start on grass to rub it out.'],
      ]}
    />
  );
}
