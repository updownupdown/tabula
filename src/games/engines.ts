/**
 * The rules of every game without any of its drawing code, so the computer
 * opponent can think in a background worker and never freeze the screen.
 */
import type { Engine } from './kit';
import * as oware from './oware/rules';
import * as morris from './morris/rules';
import * as draughts from './draughts/rules';
import * as fourRow from './fourrow/rules';
import * as reversi from './reversi/rules';
import * as bao from './bao/rules';
import * as pachisi from './pachisi/rules';
import * as puluc from './puluc/rules';
import * as turkish from './turkish/rules';
import * as intDraughts from './intdraughts/rules';
import * as go from './go/rules';
import * as seega from './seega/rules';
import * as dara from './dara/rules';
import * as shisima from './shisima/rules';
import * as achi from './achi/rules';
import * as toguz from './toguz/rules';
import * as hnefatafl from './hnefatafl/rules';
import * as yote from './yote/rules';
import * as surakarta from './surakarta/rules';
import * as hareHounds from './harehounds/rules';
import * as fanorona from './fanorona/rules';
import * as senet from './senet/rules';
import * as nineHoles from './nineholes/rules';
import * as muTorere from './mutorere/rules';
import * as backgammon from './backgammon/rules';
import * as ur from './ur/rules';
import * as alquerque from './alquerque/rules';
import * as twelve from './twelve/rules';
import * as tablut from './tablut/rules';
import * as brandubh from './brandubh/rules';
import * as foxGeese from './foxgeese/rules';
import * as konane from './konane/rules';
import * as dots from './dots/rules';
import * as hex from './hex/rules';
import * as gomoku from './gomoku/rules';
import * as mancala from './mancala/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = Engine<any, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const e = (r: any): Any => ({ initial: r.initial, moves: r.moves, play: r.play, outcome: r.outcome, evaluate: r.evaluate, order: r.order, candidates: r.candidates, chance: r.chance, choose: r.choose, turn: r.turn ?? ((s: { turn: 0 | 1 }) => s.turn) });

export const ENGINES: Record<string, Any> = {
  oware: e(oware),
  morris: e(morris),
  draughts: e(draughts),
  'four-in-a-row': e(fourRow),
  reversi: e(reversi),
  'bao': e(bao),
  'pachisi': e(pachisi),
  'puluc': e(puluc),
  'turkish': e(turkish),
  'int-draughts': e(intDraughts),
  'go': e(go),
  'seega': e(seega),
  'dara': e(dara),
  'shisima': e(shisima),
  'achi': e(achi),
  'toguz': e(toguz),
  'hnefatafl': e(hnefatafl),
  'yote': e(yote),
  'surakarta': e(surakarta),
  'hare-and-hounds': e(hareHounds),
  'fanorona': e(fanorona),
  'senet': e(senet),
  'nine-holes': e(nineHoles),
  'mu-torere': e(muTorere),
  'backgammon': e(backgammon),
  'ur': e(ur),
  'alquerque': e(alquerque),
  'twelve-morris': e(twelve),
  'tablut': e(tablut),
  'brandubh': e(brandubh),
  'fox-and-geese': e(foxGeese),
  'konane': e(konane),
  'dots': e(dots),
  'hex': e(hex),
  'gomoku': e(gomoku),
  'mancala': e(mancala),
};
