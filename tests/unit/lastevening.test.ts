// Task 50: the flight by the father's ticket, "the last evening" (E10) and its endings.
import { afterEach, describe, expect, it } from 'vitest';
import { FINAL, FLIGHT, LAST_EVENING } from '../../src/data';
import {
  chooseLast, flyByTicket, isLastEvening, lastChoices, leaveEarly, showsTicketFlight, sleepUntilMorning, ticketFail, ticketUnlocked,
} from '../../src/economy';
import type { LastChoice } from '../../src/economy';
import { defaultProfile, loadProfile, recordEnding, saveProfile } from '../../src/profile';
import { mulberry32 } from '../../src/rng';
import { actorReset, importSaveCode } from '../../src/state';
import type { GameState } from '../../src/types';
import realDay42 from '../fixtures/finale/day42-real-dc2.txt?raw';
import { makeState, shown } from './helpers';

afterEach(() => actorReset());

/** An evening at home with the ticket in the drawer, no seat. */
const evening = (overrides: Partial<GameState> = {}): GameState =>
  makeState({ day: 57, debt: 5000, seat: false, phase: 'evening', where: 'home', hours: 5, nextDue: 90, evFlags: { ticket: 'keep' }, ...overrides });
const last = (overrides: Partial<GameState> = {}): GameState => evening({ day: 59, ...overrides });
/** The ramp roll is the only draw that matters: 0 — caught, 0.999 — through. */
const caught = () => 0;
const through = () => 0.999;
/** Sleeps into the shuttle morning; the night's own draws come first, so the roll is forced for all of them. */
const morning = (game: GameState, rng: () => number = through): GameState => {
  sleepUntilMorning(game, rng);
  return game;
};

describe('ticketFail', () => {
  it('grows with the wanted level', () => {
    expect(ticketFail(evening({ heat: 6 }))).toBeGreaterThan(ticketFail(evening({ heat: 0 })));
  });

  it('falls with every day towards the shuttle', () => {
    const chances = [55, 56, 57, 58, 59, 60].map(day => ticketFail(evening({ day, debt: 0 })));
    chances.slice(1).forEach((chance, i) => expect(chance).toBeLessThan(chances[i]));
  });

  it('the formula: Grobov\'s favor and an open debt lower it, the agent raises it, the result is clamped', () => {
    const chance = FLIGHT.base - FLIGHT.chaos[2]; // day 58: far from both clamps
    expect(ticketFail(evening({ day: 58, debt: 0 }))).toBeCloseTo(chance);
    expect(ticketFail(evening({ day: 58, debt: 100 }))).toBeCloseTo(chance - FLIGHT.debtBonus);
    expect(ticketFail(evening({ day: 58, debt: 0, evFlags: { grobovFavor: 1 } }))).toBeCloseTo(chance - FLIGHT.perFavor);
    expect(ticketFail(evening({ day: 58, debt: 0, evFlags: { agent: 'sold' } }))).toBeCloseTo(chance + FLIGHT.agentSold);
    expect(ticketFail(evening({ day: 60, evFlags: { grobovFavor: 9 } }))).toBe(FLIGHT.min);
    expect(ticketFail(evening({ day: 55, debt: 0, heat: 10, evFlags: { agent: 'sold' } }))).toBeLessThanOrEqual(FLIGHT.max);
  });
});

describe('the flight by the ticket', () => {
  it('the button is grey before day 55 and the flight is impossible', () => {
    const game = evening({ day: 54 });
    expect(showsTicketFlight(game)).toBe(true);
    expect(ticketUnlocked(game)).toBe(false);
    expect(flyByTicket(game, through)).toBeNull();
    expect(game.evFlags.ticket).toBe('keep');
    expect(ticketUnlocked(evening({ day: 55 }))).toBe(true);
  });

  it.each<[string, Partial<GameState>]>([
    ['no ticket', { evFlags: {} }],
    ['the ticket was sold', { evFlags: { ticket: 'sold' } }],
    ['a seat is bought', { seat: true }],
    ['by day', { phase: 'shop' }],
    ['at the junkyard', { where: 'junk' }],
    ['"Без таймера"', { mode: 'calm' }],
    ['the game is over', { over: '"x"' }],
  ])('not offered: %s', (_name, overrides) => {
    const game = evening(overrides);
    expect(showsTicketFlight(game)).toBe(false);
    expect(flyByTicket(game, through)).toBeNull();
  });

  it('success with the debt open: the "ticket" ending with its debt line, no seat needed', () => {
    const game = evening();
    expect(flyByTicket(game, through)).toBe('flew');
    expect(game).toMatchObject({ ending: 'ticket', lv: 57, debt: 5000, seat: false });
    expect(shown(game.over)).toBe('Билет сработал. Долг остался на станции, и Гробов тоже.');
  });

  it('success with the debt closed: the plain line', () => {
    const game = evening({ debt: 0 });
    flyByTicket(game, through);
    expect(shown(game.over)).toBe('Билет на имя отца сработал. Пока.');
  });

  it('the ramp check works by the usual rules', () => {
    const game = evening({ heat: FINAL.rampHeat, credits: 1000 });
    flyByTicket(game, through);
    expect(game.credits).toBe(1000 - 1000 * FINAL.rampToll);
  });

  it('failure of the early flight: the ticket is gone, the evening goes on', () => {
    const game = evening();
    expect(flyByTicket(game, caught)).toBe('failed');
    expect(game).toMatchObject({ ending: null, over: null, phase: 'evening' });
    expect(game.evFlags.ticket).toBe('lost');
    expect(showsTicketFlight(game)).toBe(false);
  });

  it('a ticket lost earlier: the shuttle leaves without the player, with its own line', () => {
    const game = morning(last({ evFlags: { ticket: 'lost' } }));
    expect(game.ending).toBe('stayed');
    expect(shown(game.over)).toBe('Патруль забрал билет. Шаттл ушёл без тебя.');
  });
});

describe('the last evening: which buttons are open', () => {
  const rich = LAST_EVENING.takeoverCredits;
  it.each<[string, Partial<GameState>, LastChoice[]]>([
    ['nothing at all', { evFlags: {} }, ['stay']],
    ['a seat', { seat: true, evFlags: {} }, ['fly', 'stay']],
    ['a ticket', {}, ['ticket', 'stay']],
    ['a seat and a ticket: only the seat flight', { seat: true }, ['fly', 'stay']],
    ['heard the chip', { evFlags: { heardChip: true } }, ['betray', 'stay']],
    ['the mechanic trusts', { evFlags: { mechanicTrust: 1 } }, ['betray', 'stay']],
    ['the trust was reset', { evFlags: { mechanicTrust: 0 } }, ['stay']],
    ['the ledger', { debt: 0, credits: rich, evFlags: { grobovFavor: 2 } }, ['takeover', 'stay']],
    ['the ledger, a credit short', { debt: 0, credits: rich - 1, evFlags: { grobovFavor: 2 } }, ['stay']],
    ['the ledger, the debt is open', { debt: 1, credits: rich, evFlags: { grobovFavor: 2 } }, ['stay']],
    ['the ledger, too little favor', { debt: 0, credits: rich, evFlags: { grobovFavor: 1 } }, ['stay']],
    ['four at once', { debt: 0, credits: rich, evFlags: { ticket: 'keep', heardChip: true, grobovFavor: 2 } }, ['ticket', 'betray', 'takeover', 'stay']],
  ])('%s', (_name, overrides, expected) => {
    expect(lastChoices(last(overrides))).toEqual(expected);
  });

  it('is on only on the evening before the shuttle, and not after an early flight', () => {
    expect(isLastEvening(last())).toBe(true);
    expect(isLastEvening(last({ day: 58 }))).toBe(false);
    expect(isLastEvening(last({ phase: 'shop' }))).toBe(false);
    expect(isLastEvening(last({ mode: 'calm' }))).toBe(false);
    const gone = last({ debt: 0, seat: true });
    expect(leaveEarly(gone)).toBe(true);
    expect(isLastEvening(gone)).toBe(false);
    expect(chooseLast(gone, 'stay')).toBe(false);
  });

  it('a closed choice cannot be recorded; an open one can be changed until sleep', () => {
    const game = last();
    expect(chooseLast(game, 'takeover')).toBe(false);
    expect(game.evFlags.last).toBeUndefined();
    expect(chooseLast(game, 'stay')).toBe(true);
    expect(chooseLast(game, 'ticket')).toBe(true);
    expect(game.evFlags.last).toBe('ticket');
    expect(game.ending).toBeNull();
  });
});

describe('the shuttle morning', () => {
  it.each<[LastChoice, Partial<GameState>, GameState['ending']]>([
    ['fly', { seat: true, evFlags: {} }, 'left'],
    ['ticket', {}, 'ticket'],
    ['betray', { evFlags: { heardChip: true } }, 'betray'],
    ['takeover', { debt: 0, credits: 9000, evFlags: { grobovFavor: 2 } }, 'takeover'],
    ['stay', { seat: true, evFlags: {} }, 'stayed'],
  ])('%s → %s', (choice, overrides, ending) => {
    const game = last(overrides);
    expect(chooseLast(game, choice)).toBe(true);
    expect(game.ending).toBeNull();
    morning(game);
    expect(game).toMatchObject({ day: 60, ending });
  });

  it('no choice made: a seat flies, no seat stays, even with a ticket', () => {
    expect(morning(last({ seat: true })).ending).toBe('left');
    expect(morning(last()).ending).toBe('stayed');
  });

  it('the ticket fails in the morning: stayed, with the ticket line', () => {
    const game = last({ evFlags: { ticket: 'keep', agent: 'sold' }, heat: 10, debt: 0 });
    chooseLast(game, 'ticket');
    morning(game, caught);
    expect(game.ending).toBe('stayed');
    expect(game.evFlags.ticket).toBe('lost');
    expect(shown(game.over)).toBe('Патруль забрал билет. Шаттл ушёл без тебя.');
  });

  it('a choice that is no longer open falls back to the standard', () => {
    const game = last({ debt: 0, credits: 9000, evFlags: { grobovFavor: 2 } });
    chooseLast(game, 'takeover');
    game.credits = 100; // spent at the market after deciding
    expect(morning(game).ending).toBe('stayed');
  });

  it('a seat bought after choosing the ticket flies by the seat', () => {
    const game = last();
    chooseLast(game, 'ticket');
    game.seat = true;
    expect(morning(game, caught).ending).toBe('left');
    expect(game.evFlags.ticket).toBe('keep');
  });
});

describe('profile and old saves', () => {
  it('the profile remembers ticket, betray and takeover', () => {
    const profile = defaultProfile();
    const data = new Map<string, string>();
    const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, removeItem: (key: string) => { data.delete(key); } };
    (['ticket', 'betray', 'takeover'] as const).forEach(ending => expect(recordEnding(profile, 'story', ending)).toBe(true));
    saveProfile(profile, store);
    expect(loadProfile(store).endings.story).toEqual(['ticket', 'betray', 'takeover']);
  });

  it('the day 42 fixture loads, without a ticket', async () => {
    const game = (await importSaveCode(realDay42.trim()))!;
    expect(game).toBeTruthy();
    expect(game.evFlags.ticket).toBeUndefined();
  });

  it('the early flight without a ticket is as before', () => {
    const game = makeState({ day: 45, debt: 0, seat: true, phase: 'evening', where: 'home', hours: 5, nextDue: 90 });
    expect(leaveEarly(game)).toBe(true);
    expect(game).toMatchObject({ ending: 'left', lv: 45 });
    expect(shown(game.over)).toContain('День 45');
  });
});

describe('determinism', () => {
  it('the same seed gives the same ramp', () => {
    const play = () => flyByTicket(evening(), mulberry32(11));
    expect(play()).toBe(play());
  });
});
