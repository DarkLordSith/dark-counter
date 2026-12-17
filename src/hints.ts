// =====================================================================
//  hints.ts — first-time hints from Yakov (task 52): which one is on the
//  screen now. Pure rules over GameState, no DOM and no rng; ui.ts draws
//  the card. The only field touched is `hn`: the hints already closed and
//  the one shown now. A game without `hn` (a save from before) gets none.
// =====================================================================
import { DEVICE_NAMES } from './data';
import { day0Of } from './day0';
import { HINT_IDS } from './hintsave';
import { canBuyDevice } from './economy';
import type { SceneFigure } from './actionbar';
import type { GameState, HintId } from './types';

/** When a hint has something to talk about. The order is the priority. */
const WHEN: Record<HintId, (state: GameState, figure: SceneFigure) => boolean> = {
  payment: (state, figure) => state.cust?.kind === 'rent' && figure.phase === 'idle',
  stolen: (state, figure) => {
    const offered = state.cust?.kind === 'sell' && figure.phase === 'idle' ? [state.cust.item] : [];
    return [...offered, ...state.inv].some(item => item.k.serial && item.stolen);
  },
  broken: state => state.inv.some(item => item.k.flaw && item.defect),
  evening: state => state.phase === 'evening',
  device: state => DEVICE_NAMES.some(device => canBuyDevice(state, device)),
};

export { HINT_IDS };

/** A new game gets hints. */
export function startHints(game: GameState): void {
  game.hn = { seen: [] };
}

/** What the screen knows: the ☰ switch, a window over the game, a hint closed a moment ago. */
export interface HintScreen {
  enabled: boolean;
  /** Another window or modal is open: a new hint waits. */
  busy: boolean;
  /** A hint was just closed: the next one waits for the player's next move. */
  hold: boolean;
  figure: SceneFigure;
}

/**
 * Brings `hn.now` up to date and returns whether the game changed (then it needs saving).
 * A shown hint stays until it is closed or its moment has passed (then it counts as seen);
 * with none shown, the first unseen one whose moment it is comes up.
 */
export function syncHints(game: GameState, screen: HintScreen): boolean {
  const hints = game.hn;
  if (!hints) {
    return false;
  }
  if (!screen.enabled || game.over || day0Of(game)) {
    const had = hints.now !== undefined;
    delete hints.now;
    return had;
  }
  let expired = false;
  if (hints.now) {
    // under a window the hint is only hidden: it is judged again when the window closes
    if (screen.busy || WHEN[hints.now](game, screen.figure)) {
      return false;
    }
    expired = closeHint(game);
  }
  if (screen.busy || screen.hold || game.where === 'junk') {
    return expired;
  }
  const next = HINT_IDS.find(id => !hints.seen.includes(id) && WHEN[id](game, screen.figure));
  if (!next) {
    return expired;
  }
  hints.now = next;
  return true;
}

/** A tap on the hint: it is seen and gone. */
export function closeHint(game: GameState): boolean {
  const hints = game.hn;
  if (!hints?.now) {
    return false;
  }
  if (!hints.seen.includes(hints.now)) {
    hints.seen.push(hints.now);
  }
  delete hints.now;
  return true;
}
