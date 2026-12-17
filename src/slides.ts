// =====================================================================
//  slides.ts — the slideshow engine (task 53): a deck of frames drawn in
//  code, one after another, with "next" and "skip". Pure: no DOM, no
//  canvas, no rng. It knows nothing about what a frame shows — the
//  content is a list of `Slide` (introslides.ts for the intro; the
//  endings slideshow, С11, will bring its own list to the same engine).
//  ui.ts owns the screen: the canvas, the caption, the clock.
// =====================================================================

/** [x, y, w, h, color] in scene pixels (160×100), like every sprite of the game. */
export type SlideRect = [number, number, number, number, string];

export interface Slide<Id extends string = string> {
  /** Caption key tail: the text of the frame is `<deck>.<id>` in the dictionaries. */
  id: Id;
  /** How long its motion lasts, ms; after that the frame stands still. */
  ms: number;
  /** The frame at progress 0…1 of its motion. At 1 it is the finished picture. */
  draw: (progress: number) => SlideRect[];
}

export interface DeckRun {
  /** Index of the frame on the screen. */
  i: number;
}

export const startDeck = (): DeckRun => ({ i: 0 });

/** "Дальше": the next frame; false after the last one (the deck is over). */
export function deckNext(run: DeckRun, count: number): boolean {
  if (run.i + 1 >= count) {
    return false;
  }
  run.i += 1;
  return true;
}

export const isLastSlide = (run: DeckRun, count: number): boolean => run.i + 1 >= count;

/** Progress of a frame's motion after `elapsedMs`; with reduced motion the frame is finished at once. */
export function slideProgress(elapsedMs: number, slide: Slide, reducedMotion: boolean): number {
  if (reducedMotion || slide.ms <= 0) {
    return 1;
  }
  return Math.min(1, Math.max(0, elapsedMs / slide.ms));
}

/** Eases a progress 0…1 so motion starts and ends softly. */
export const easeInOut = (p: number): number => p * p * (3 - 2 * p);

/** Whole-pixel position between two values (pixel art does not move by halves). */
export const lerpPx = (from: number, to: number, p: number): number => Math.round(from + (to - from) * p);
