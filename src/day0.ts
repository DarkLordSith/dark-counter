// =====================================================================
//  day0.ts — Day 0 (task 51): the scripted scene before day 1 of a new game.
//  Yakov, the check of the father's player, one haggle, Grobov (not in calm),
//  "Обещал.". Pure rules over GameState, no DOM and no rng.
//
//  Day 0 lies on top of the ready day 1: the only field it touches is `d0`,
//  so the money, the stock, the heat, the fame, the stats and the rng are
//  exactly those of a game without it. At the end `d0` keeps one flag.
// =====================================================================
import { DAY0, DEBT, LANDLORD_SEED } from './data';
import { tx } from './i18n';
import type { Tx } from './i18n';
import type { Day0Run, Day0Step, GameState, Mode } from './types';

const STEPS: readonly Day0Step[] = ['yakov', 'check', 'found', 'tip', 'haggle', 'sold', 'grobov', 'ask', 'promise'];

/** The steps of a mode, in order: calm has no Grobov (and so no payment date). */
export const day0Steps = (mode: Mode): readonly Day0Step[] => mode === 'story' ? STEPS : STEPS.filter(step => step !== 'grobov');

/** Puts a new game at the first step of Day 0. */
export function startDay0(game: GameState): void {
  game.d0 = { s: STEPS[0] };
}

/** Day 0 in progress, or null: finished, skipped, or a game that never had it. */
export function day0Of(game: GameState): Day0Run | null {
  return typeof game.d0 === 'object' && !game.over ? game.d0 : null;
}

/** For migrate(): is this a value of `d0` this build understands? */
export function isDay0Value(value: unknown): boolean {
  if (value === 'done' || value === 'skipped') {
    return true;
  }
  return typeof value === 'object' && value !== null && (STEPS as readonly unknown[]).includes((value as { s?: unknown }).s);
}

/** "Дальше": the next step, or the end. The check and the haggle are left only by their own moves. */
export function day0Next(game: GameState): boolean {
  const run = day0Of(game);
  if (!run || run.s === 'check' || run.s === 'haggle') {
    return false;
  }
  const next = STEPS.slice(STEPS.indexOf(run.s) + 1).find(step => day0Steps(game.mode).includes(step));
  game.d0 = next ? { ...run, s: next } : 'done';
  return true;
}

export function day0Check(game: GameState): boolean {
  if (day0Of(game)?.s !== 'check') {
    return false;
  }
  game.d0 = { s: 'found' };
  return true;
}

/** The buyer's chance for a price: certain up to his ceiling, none above it (the lesson has no dice). */
export const day0Chance = (price: number): number => price <= DAY0.cap ? 1 : 0;

/** The player names a price. Too much costs nothing: the buyer waits for another one. */
export function day0Ask(game: GameState, price: number): boolean {
  if (day0Of(game)?.s !== 'haggle') {
    return false;
  }
  game.d0 = day0Chance(price) ? { s: 'sold', p: price } : { s: 'haggle', no: 'dear' };
  return true;
}

/** "За 60": the buyer's own price. */
export function day0Take(game: GameState): boolean {
  if (day0Of(game)?.s !== 'haggle') {
    return false;
  }
  game.d0 = { s: 'sold', p: DAY0.offer };
  return true;
}

/** "Отказать": the buyer stays, the scene still ends in a sale. */
export function day0Refuse(game: GameState): boolean {
  if (day0Of(game)?.s !== 'haggle') {
    return false;
  }
  game.d0 = { s: 'haggle', no: 'refused' };
  return true;
}

export function skipDay0(game: GameState): boolean {
  if (!day0Of(game)) {
    return false;
  }
  game.d0 = 'skipped';
  return true;
}

export type Day0Speaker = 'yakov' | 'buyer' | 'grobov';

export function day0Speaker(step: Day0Step): Day0Speaker {
  if (step === 'haggle' || step === 'sold') {
    return 'buyer';
  }
  return step === 'grobov' ? 'grobov' : 'yakov';
}

const SEEDS: Record<Day0Speaker, number> = { yakov: DAY0.yakovSeed, buyer: DAY0.buyerSeed, grobov: LANDLORD_SEED };

export const day0Seed = (run: Day0Run): number => SEEDS[day0Speaker(run.s)];

/** The father's player lies on the counter from the check to the sale. */
export const day0ShowsPlayer = (step: Day0Step): boolean => ['check', 'found', 'tip', 'haggle'].includes(step);

/** What the figure at the counter says. */
export function day0Line(run: Day0Run): Tx {
  if (run.s === 'haggle') {
    return run.no ? tx(`day0.line.${run.no}`) : tx('day0.line.haggle', { n: DAY0.offer });
  }
  if (run.s === 'sold') {
    return tx('day0.line.sold', { n: run.p ?? DAY0.offer });
  }
  return tx(`day0.line.${run.s}`);
}

/** Grobov's numbers for the pane: the same ones day 1 starts with. */
export const day0Debt = (game: GameState): { debt: number; payment: number; days: number } =>
  ({ debt: game.debt, payment: game.owed, days: DEBT.periodDays });
