/**
 * Every playable puzzle, seen the same way by the home screens: its numbered
 * list, how to describe a size, and its scenery.
 */
import type { ComponentType } from 'react';
import { BoardArt } from './art/BoardArt';
import { PACK } from './tents/pack';
import { TentsArt } from './TentsList';
import { futoshiki } from '../puzzles/futoshiki/def';
import { towers } from '../puzzles/towers/def';
import { lights } from '../puzzles/lights/def';
import { shade } from '../puzzles/shade/def';
import { mines } from '../puzzles/mines/def';
import { stars } from '../puzzles/stars/def';
import { numberPlace } from '../puzzles/numberplace/def';
import { binary } from '../puzzles/binary/def';
import { islands } from '../puzzles/islands/def';
import { cages } from '../puzzles/cages/def';
import { thermo } from '../puzzles/thermo/def';
import { regions } from '../puzzles/regions/def';
import { blocks } from '../puzzles/blocks/def';
import { rects } from '../puzzles/rects/def';
import { numPath } from '../puzzles/numpath/def';
import { sight } from '../puzzles/sight/def';
import { tetro } from '../puzzles/tetro/def';
import { tanks } from '../puzzles/tanks/def';
import { slant } from '../puzzles/slant/def';
import { weights } from '../puzzles/weights/def';
import { dominoes } from '../puzzles/dominoes/def';
import { dotPairs } from '../puzzles/dotpairs/def';
import { letters } from '../puzzles/letters/def';
import { magnets } from '../puzzles/magnets/def';
import { yinyang } from '../puzzles/yinyang/def';
import { between } from '../puzzles/between/def';
import { ripples } from '../puzzles/ripples/def';
import { arrows } from '../puzzles/arrows/def';
import { signpost } from '../puzzles/signpost/def';
import { towersums } from '../puzzles/towersums/def';
import { galaxies } from '../puzzles/galaxies/def';
import { mosaic } from '../puzzles/mosaic/def';
import { links } from '../puzzles/links/def';
import { tracks } from '../puzzles/tracks/def';
import { network } from '../puzzles/network/def';
import { wall } from '../puzzles/wall/def';
import { detour } from '../puzzles/detour/def';
import { doubles } from '../puzzles/doubles/def';
import { lighthouses } from '../puzzles/lighthouses/def';
import { fourcolours } from '../puzzles/fourcolours/def';
import { golf } from '../puzzles/golf/def';
import { stones } from '../puzzles/stones/def';
import { mobile } from '../puzzles/mobile/def';
import { packing } from '../puzzles/packing/def';
import { lasers } from '../puzzles/lasers/def';
import { liars } from '../puzzles/liars/def';
import { code } from '../puzzles/code/def';
import { cipher } from '../puzzles/cipher/def';
import { winds } from '../puzzles/winds/def';
import { twins } from '../puzzles/twins/def';
import { numfit } from '../puzzles/numfit/def';
import { countryroad } from '../puzzles/countryroad/def';
import { balloons } from '../puzzles/balloons/def';
import { triangles } from '../puzzles/triangles/def';
import { mirrors } from '../puzzles/mirrors/def';
import { runs } from '../puzzles/runs/def';
import { colourNono } from '../puzzles/colournono/def';
import { killer } from '../puzzles/killer/def';
import { statues } from '../puzzles/statues/def';
import { rooms } from '../puzzles/rooms/def';
import { fleet } from '../puzzles/fleet/def';
import { pearls } from '../puzzles/pearls/def';
import { nonograms } from '../puzzles/nonograms/def';
import { bridges } from '../puzzles/bridges/def';
import { crossSums } from '../puzzles/crosssums/def';
import { loop } from '../puzzles/loop/def';
import type { PuzzleDef } from '../puzzles/kit';
import type { GameDef } from '../games/kit';
import { oware } from '../games/oware/def';
import { morris } from '../games/morris/def';
import { draughts } from '../games/draughts/def';
import { fourRow } from '../games/fourrow/def';
import { reversi } from '../games/reversi/def';
import { bao } from '../games/bao/def';
import { pachisi } from '../games/pachisi/def';
import { puluc } from '../games/puluc/def';
import { turkish } from '../games/turkish/def';
import { intDraughts } from '../games/intdraughts/def';
import { go } from '../games/go/def';
import { seega } from '../games/seega/def';
import { dara } from '../games/dara/def';
import { shisima } from '../games/shisima/def';
import { achi } from '../games/achi/def';
import { toguz } from '../games/toguz/def';
import { hnefatafl } from '../games/hnefatafl/def';
import { yote } from '../games/yote/def';
import { surakarta } from '../games/surakarta/def';
import { hareHounds } from '../games/harehounds/def';
import { fanorona } from '../games/fanorona/def';
import { senet } from '../games/senet/def';
import { nineHoles } from '../games/nineholes/def';
import { muTorere } from '../games/mutorere/def';
import { backgammon } from '../games/backgammon/def';
import { ur } from '../games/ur/def';
import { alquerque } from '../games/alquerque/def';
import { twelve } from '../games/twelve/def';
import { tablut } from '../games/tablut/def';
import { brandubh } from '../games/brandubh/def';
import { foxGeese } from '../games/foxgeese/def';
import { konane } from '../games/konane/def';
import { dots } from '../games/dots/def';
import { hex } from '../games/hex/def';
import { gomoku } from '../games/gomoku/def';
import { mancala } from '../games/mancala/def';

export interface Playable {
  id: string;
  list: { n: number; grade: number }[];
  size: (n: number) => string;
  Art: ComponentType;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const KIT: Record<string, PuzzleDef<any, any>> = { futoshiki, nonograms, bridges, 'cross-sums': crossSums, loop, towers, lights, shade, mines, stars, numberplace: numberPlace, binary, islands, cages, thermo, regions, fleet, pearls, blocks, rects, numpath: numPath, sight, tetro, rooms, tanks, slant, weights, dominoes, dotpairs: dotPairs, letters, magnets, yinyang, between, ripples, arrows, signpost, towersums, galaxies, mosaic, links, tracks, network, wall, detour, doubles, statues, killer, colournono: colourNono, lighthouses, runs, mirrors, triangles, balloons, countryroad, golf, fourcolours, stones, mobile, packing, lasers, liars, code, cipher, winds, twins, numfit };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fromDef = (def: PuzzleDef<any, any>): Playable => ({
  id: def.id,
  list: def.pack.puzzles,
  size: (n) => def.pack.size(n),
  Art: def.Art,
});

export const PLAYABLE: Record<string, Playable> = {
  tents: { id: 'tents', list: PACK.puzzles, size: (n) => { const p = PACK.puzzles[n - 1]; return `${p.rows}×${p.cols}`; }, Art: TentsArt },
  ...Object.fromEntries(Object.values(KIT).map((d) => [d.id, fromDef(d)])),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAMES: Record<string, GameDef<any, any>> = { oware, morris, draughts, 'four-in-a-row': fourRow, reversi, 'mancala': mancala, 'gomoku': gomoku, 'hex': hex, 'dots': dots, 'konane': konane, 'fox-and-geese': foxGeese, 'brandubh': brandubh, 'tablut': tablut, 'twelve-morris': twelve, 'alquerque': alquerque, 'ur': ur, 'backgammon': backgammon, 'mu-torere': muTorere, 'nine-holes': nineHoles, 'senet': senet, 'fanorona': fanorona, 'hare-and-hounds': hareHounds, 'surakarta': surakarta, 'yote': yote, 'hnefatafl': hnefatafl, 'toguz': toguz, 'achi': achi, 'shisima': shisima, 'dara': dara, 'seega': seega, 'go': go, 'int-draughts': intDraughts, 'turkish': turkish, 'puluc': puluc, 'pachisi': pachisi, 'bao': bao };

// Every header and thumbnail is cut from the item's own board (see art/BoardArt),
// and its colours come from that board too (art/palette.css).
for (const d of [...Object.values(KIT), ...Object.values(GAMES)]) {
  const c = `--c-${d.id}`;
  d.theme = { ...d.theme, accent: `var(${c})`, sky: `var(${c}-sky)`, fade: `var(${c}-sky)`, tint: `var(${c}-tint)`, ink: `var(${c}-ink)` };
  const Art = () => <BoardArt id={d.id} bg={d.theme.sky} />;
  d.Art = Art;
  if (PLAYABLE[d.id]) PLAYABLE[d.id].Art = Art;
}
