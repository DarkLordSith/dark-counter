// =====================================================================
//  introslides.ts — the content of the intro slideshow (task 53): five
//  frames of a new "Начало конца" game, drawn in code from the current
//  palette (a draft look: the big graphics pass comes when the game is
//  ready). Pure data and geometry. Captions: `intro.<id>` in lang/*.
//  The slideshow lies before Day 0 and touches no state; it is shown
//  while the new game stands on the first step of Day 0.
// =====================================================================
import { BASE } from './palette';
import { easeInOut, lerpPx } from './slides';
import type { Slide, SlideRect } from './slides';
import type { GameState } from './types';

/** Only a player who has not seen it (task 55: once, the profile remembers), a new "Начало конца" game that has not left the first step of Day 0 sees the intro. */
export const introDue = (game: GameState, seen = false): boolean =>
  !seen && game.mode === 'story' && !game.over && typeof game.d0 === 'object' && game.d0.s === 'yakov';

const SKY = BASE.bg;
const STAR = BASE.lamp;

/** A few fixed stars: the same on every frame, no randomness. */
const STARS: readonly [number, number][] = [[8, 6], [27, 14], [49, 5], [71, 12], [96, 4], [118, 11], [141, 7], [152, 18], [14, 30], [135, 31]];
const starRects = (): SlideRect[] => STARS.map(([x, y]): SlideRect => [x, y, 1, 1, STAR]);

/** The station: a hull and rows of lit windows; `tilt` (0…1) slides its right half down. */
function station(tilt: number): SlideRect[] {
  const rects: SlideRect[] = [];
  for (let column = 0; column < 20; column += 1) {
    const x = 20 + column * 6;
    const drop = Math.round(tilt * Math.max(0, column - 6) * 0.9);
    rects.push([x, 44 + drop, 6, 30, BASE.wall], [x, 44 + drop, 6, 1, BASE.line]);
    for (let row = 0; row < 3; row += 1) {
      const lit = (column * 7 + row * 3) % 5 !== 0;
      rects.push([x + 2, 49 + row * 8 + drop, 2, 3, lit ? BASE.lamp : BASE.line]);
    }
  }
  return rects;
}

/** The shuttle: a hull with a flame, flying right and up. */
function shuttle(p: number): SlideRect[] {
  const x = lerpPx(14, 140, p);
  const y = lerpPx(40, 8, p);
  return [
    [x, y, 10, 4, BASE.fg],
    [x + 10, y + 1, 3, 2, BASE.fg],
    [x + 2, y - 2, 4, 2, BASE.line],
    [x - 3, y + 1, 3, 2, BASE.wear],
    [x - 5, y + 1, 2, 2, BASE.risk],
  ];
}

function drawStation(p: number): SlideRect[] {
  const tilt = easeInOut(Math.min(1, p * 1.4));
  return [[0, 0, 160, 100, SKY], ...starRects(), ...station(tilt), ...shuttle(easeInOut(p))];
}

/** The shop seen from the street: counter, the lit sign, the doorway. */
function shopBack(): SlideRect[] {
  return [
    [0, 0, 160, 100, BASE.wall],
    [0, 70, 160, 30, BASE.bg],
    [0, 70, 160, 2, BASE.line],
    [14, 38, 132, 4, BASE.rustDark],
    [14, 52, 132, 4, BASE.rustDark],
    [58, 8, 44, 12, BASE.ink],
    [60, 10, 40, 8, BASE.action],
    [8, 20, 28, 50, BASE.ink],
    [10, 22, 24, 48, SKY],
  ];
}

/** A figure in a jacket, `x` the left edge, feet on y 70. */
function figure(x: number, jacket: string, head: string): SlideRect[] {
  return [
    [x + 2, 40, 8, 8, head],
    [x, 48, 12, 16, jacket],
    [x + 1, 64, 4, 6, BASE.ink],
    [x + 7, 64, 4, 6, BASE.ink],
  ];
}

/** The counter, the ledger on it and the debt counter above. */
function counterAndLedger(p: number): SlideRect[] {
  const digits = Math.round(p * 9);
  const bars: SlideRect[] = [];
  for (let digit = 0; digit < 5; digit += 1) {
    bars.push([108 + digit * 7, 28, 5, 7, digit < Math.ceil(digits / 2) ? BASE.risk : BASE.line]);
  }
  return [
    [0, 70, 160, 10, BASE.panel],
    [0, 70, 160, 1, BASE.action],
    [118, 64, 18, 6, BASE.fg],
    [120, 65, 14, 1, BASE.ink],
    [120, 67, 10, 1, BASE.ink],
    [104, 24, 38, 15, BASE.ink],
    ...bars,
  ];
}

function drawLedger(p: number): SlideRect[] {
  const grobovX = lerpPx(-3, 22, easeInOut(Math.min(1, p * 2)));
  return [...shopBack(), ...figure(grobovX, BASE.line, BASE.skin), ...counterAndLedger(p)];
}

function drawDeck(p: number): SlideRect[] {
  const slide = lerpPx(0, 6, p);
  const rects: SlideRect[] = [[0, 0, 160, 100, SKY], ...starRects()];
  for (let row = 0; row < 4; row += 1) {
    rects.push([14, 24 + row * 16, 132, 10, row === 3 ? BASE.ink : BASE.wall]);
    for (let column = 0; column < 11; column += 1) {
      rects.push([18 + column * 12 + (row % 2) * slide, 27 + row * 16, 4, 4, (column + row) % 3 === 0 ? BASE.wear : BASE.line]);
    }
  }
  return rects;
}

function drawJunk(p: number): SlideRect[] {
  const rects: SlideRect[] = [[0, 0, 160, 100, BASE.ink], [0, 60, 160, 40, BASE.panel]];
  const heap = lerpPx(0, 12, p);
  for (let n = 0; n < 12; n += 1) {
    const x = 20 + n * 10;
    const h = 6 + ((n * 5) % 9) + (n > 3 && n < 8 ? heap : 0);
    rects.push([x, 60 - h, 9, h, n % 3 === 0 ? BASE.rust : BASE.wall]);
  }
  rects.push([76 + lerpPx(0, 3, p), 36, 3, 3, BASE.lamp]);
  return rects;
}

function drawLastShuttle(p: number): SlideRect[] {
  const days = 60 - Math.round(p * 59);
  const bars: SlideRect[] = [];
  for (let n = 0; n < 60; n += 1) {
    bars.push([20 + n * 2, 74, 1, 6, n >= 60 - days ? BASE.wear : BASE.line]);
  }
  return [[0, 0, 160, 100, SKY], ...starRects(), ...shuttle(0.15), [10, 66, 140, 1, BASE.line], ...bars];
}

export type IntroId = 'station' | 'debt' | 'deck' | 'junk' | 'shuttle';

export const INTRO_SLIDES: readonly Slide<IntroId>[] = [
  { id: 'station', ms: 3200, draw: drawStation },
  { id: 'debt', ms: 2600, draw: drawLedger },
  { id: 'deck', ms: 2400, draw: drawDeck },
  { id: 'junk', ms: 2400, draw: drawJunk },
  { id: 'shuttle', ms: 2800, draw: drawLastShuttle },
];
