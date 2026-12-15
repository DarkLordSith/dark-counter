// Task 38, "Финал v1": the early flight, the ramp check, the tiers by money on board, the run stats.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVAC_WAVES, FINAL, waveOf } from '../../src/data';
import {
  buyFromSeller, buySeat, canBuySeat, canLeaveEarly, closeShop, dig, finalTier, goToJunkyard, leaveEarly, payEarly, rampToll,
  sellBatch, sellToBuyer, sleepUntilMorning, toggleCart,
} from '../../src/economy';
import { gameRng, mulberry32 } from '../../src/rng';
import { actorReset, createGame, importSaveCode, migrate } from '../../src/state';
import type { GameState, SavedGame } from '../../src/types';
import { RU } from '../../src/lang/ru';
import { EN } from '../../src/lang/en';
import { makeItem, makePresentedBuyer, makeSeller, makeState, shown } from './helpers';

/** An evening at home with the debt closed and the seat bought: the early flight is possible. */
const ready = (overrides: Partial<GameState> = {}): GameState =>
  makeState({ day: 45, debt: 0, seat: true, phase: 'evening', where: 'home', hours: 5, nextDue: 90, ...overrides });

const rampCheck = FINAL.rampCheck;
afterEach(() => {
  vi.restoreAllMocks();
  actorReset();
  FINAL.rampCheck = rampCheck;
});

describe('the early flight: only with every condition of п.1', () => {
  it('is possible on an evening at home, debt 0, seat bought, before the shuttle', () => {
    expect(canLeaveEarly(ready())).toBe(true);
  });

  it.each<[string, Partial<GameState>]>([
    ['calm "Без таймера"', { mode: 'calm' }],
    ['the debt is not closed', { debt: 100 }],
    ['no seat', { seat: false }],
    ['in the shop by day', { phase: 'shop' }],
    ['at the junkyard', { where: 'junk' }],
    ['on the shuttle day', { day: 60 }],
    ['the game is over', { over: '"x"' }],
  ])('not: %s', (_name, overrides) => {
    const game = ready(overrides);
    expect(canLeaveEarly(game)).toBe(false);
    expect(leaveEarly(game)).toBe(false);
    expect(game.ending).toBeNull();
  });

  it('ends as "left" with the day of departure and its own line', () => {
    const game = ready({ credits: 1800 });
    expect(leaveEarly(game)).toBe(true);
    expect(game).toMatchObject({ ending: 'left', lv: 45, credits: 1800 });
    expect(shown(game.over)).toBe('Грузовой рейс волны 2 ушёл ночью. Ты на борту. День 45.');
  });

  it('the shuttle of day 60 works as before and keeps lv = shuttleDay', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // no raid
    const game = makeState({ day: 59, debt: 0, seat: true, nextDue: 63 });
    closeShop(game);
    sleepUntilMorning(game, gameRng);
    expect(game).toMatchObject({ day: 60, ending: 'left', lv: 60 });
    expect(shown(game.over)).toBe(RU.ending.left.line);
  });

  it('a game that stayed has no day of departure', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const game = makeState({ day: 59, debt: 0, seat: false, nextDue: 63 });
    closeShop(game);
    sleepUntilMorning(game, gameRng);
    expect(game.ending).toBe('stayed');
    expect(game.lv).toBeUndefined();
  });
});

describe('the ramp check', () => {
  it('heat at the threshold or more: the patrol takes its share of the money on board', () => {
    const game = ready({ credits: 2000, heat: FINAL.rampHeat });
    expect(rampToll(game)).toBe(500);
    leaveEarly(game);
    expect(game.credits).toBe(1500);
    expect(game.st.toll).toBe(500);
  });

  it('below the threshold: nothing', () => {
    const game = ready({ credits: 2000, heat: FINAL.rampHeat - 1 });
    leaveEarly(game);
    expect(game.credits).toBe(2000);
    expect(game.st.toll).toBeUndefined();
  });

  it('rampCheck = false: nothing, whatever the heat', () => {
    FINAL.rampCheck = false;
    const game = ready({ credits: 2000, heat: 10 });
    expect(rampToll(game)).toBe(0);
    leaveEarly(game);
    expect(game.credits).toBe(2000);
  });

  it('on day 60 too', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const game = makeState({ day: 59, debt: 0, seat: true, nextDue: 63, credits: 4000, heat: 10 });
    closeShop(game);
    const heat = game.heat; // the night cools the heat by one: the check is on the morning's heat
    sleepUntilMorning(game, gameRng);
    expect(game.ending).toBe('left');
    expect(game.st.toll).toBe(heat - 1 >= FINAL.rampHeat ? 1000 : undefined);
  });
});

describe('the tier by money on board', () => {
  it('poor < tierOk ≤ ok < tierRich ≤ rich', () => {
    expect(finalTier(FINAL.tierOk - 1)).toBe('poor');
    expect(finalTier(FINAL.tierOk)).toBe('ok');
    expect(finalTier(FINAL.tierRich - 1)).toBe('ok');
    expect(finalTier(FINAL.tierRich)).toBe('rich');
  });

  it('every tier and the final lines are in both dictionaries', () => {
    expect(Object.keys(EN.final.tier)).toEqual(Object.keys(RU.final.tier));
    expect(EN.ending.left.lineEarly).toContain('{day}');
  });
});

describe('the run stats', () => {
  it('a new game counts from day 1', () => {
    expect(createGame('story', mulberry32(1)).st).toEqual({ from: 1, dc: null, earn: 0, deals: 0, raids: 0, star: null });
  });

  it('sales add to "earned" and every deal is counted: seller, buyer, wholesaler batch', () => {
    const game = makeState({ credits: 1000 });
    game.cust = makeSeller({ ask: 100 });
    buyFromSeller(game);
    const sold = makeItem('battery');
    game.inv.push(sold);
    game.cust = makePresentedBuyer({ item: sold, offer: 120 });
    sellToBuyer(game);
    const batch = [makeItem('ration'), makeItem('water')];
    game.inv.push(...batch);
    game.cust = { name: 'Тест', seed: 1, pat: 5, max: 5, done: {}, msg: '', kind: 'bulk', grp: 'household', bud: 5000, cart: [], off: 0 };
    batch.forEach(item => toggleCart(game, item.uid));
    const before = game.credits;
    sellBatch(game);
    expect(game.st.deals).toBe(3);
    expect(game.st.earn).toBe(120 + game.credits - before);
  });

  it('the day the debt first reached 0', () => {
    const game = makeState({ day: 30, debt: 500, credits: 800 });
    payEarly(game, 300);
    expect(game.st.dc).toBeNull();
    game.day = 31;
    payEarly(game, 500);
    expect(game.st.dc).toBe(31);
  });

  it('junkyard runs count visits, not digs; the best ★ find', () => {
    const game = makeState({ phase: 'evening', hours: 5 });
    goToJunkyard(game, gameRng);
    expect(game.st.raids).toBe(1);
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.5).mockReturnValue(0); // one find, rare
    dig(game, gameRng);
    dig(game, gameRng);
    expect(game.st.raids).toBe(1);
    expect(game.st.star).not.toBeNull();
  });
});

// Synthetic save and the real one of playtest 19.11: the same checks on both.
const finaleSaves = Object.entries(
  import.meta.glob<string>('../fixtures/finale/day42-*-dc2.txt', { query: '?raw', import: 'default', eager: true }),
).map(([file, code]) => [file.split('/').pop()!, code.trim()] as const);

it('both day-42 saves are there', () => {
  expect(finaleSaves.map(([file]) => file).sort()).toEqual(['day42-debt0-dc2.txt', 'day42-real-dc2.txt']);
});

describe.each(finaleSaves)('a save before the finale (day 42, debt closed): %s', (_file, code) => {
  it('loads; its stats count from the load day, the debt day is unknown', async () => {
    const game = (await importSaveCode(code))!;
    expect(game).toMatchObject({ day: 42, debt: 0, seat: false, mode: 'story' });
    expect(game.st).toEqual({ from: 42, dc: null, earn: 0, deals: 0, raids: 0, star: null });
  });

  it('the early flight is there once the seat is bought, in the evening', async () => {
    const game = (await importSaveCode(code))!;
    expect(canLeaveEarly(game)).toBe(false); // no seat yet
    game.credits = 5000; // the seat costs 4100 on day 42
    expect(canBuySeat(game)).toBe(true);
    buySeat(game);
    closeShop(game);
    expect(canLeaveEarly(game)).toBe(true);
    expect(leaveEarly(game)).toBe(true);
    expect(game).toMatchObject({ ending: 'left', lv: 42 });
  });

});

it('migrate() keeps the stats a newer save already has', () => {
  const game = makeState();
  game.st.deals = 7;
  expect(migrate(structuredClone(game) as SavedGame)?.st.deals).toBe(7);
});

// Task 45: evacuation waves (story only), the wave wrap of the early flight, "ты" instead of "вы".
describe('evacuation waves (task 45)', () => {
  it('waveOf: 0 before day 20, then 1 (20), 2 (40), 3 (55)', () => {
    expect([1, 19, 20, 39, 40, 54, 55, 60].map(waveOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(EVAC_WAVES).toEqual([20, 40, 55]);
  });

  const morningOf = (mode: GameState['mode'], day: number) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const game = makeState({ mode, day: day - 1, debt: 5000, nextDue: 99, phase: 'evening', where: 'home', hours: 5 });
    return { game, report: sleepUntilMorning(game, gameRng) };
  };

  it('story: the announcement is in the morning report and in the log', () => {
    const { game, report } = morningOf('story', 20);
    expect(report.wave).toBe(1);
    expect(game.log.some(line => shown(line).includes('Эвакуационная волна 1'))).toBe(true);
  });

  it('story: no line on an ordinary day; "Без таймера": no waves at all', () => {
    expect(morningOf('story', 21).report.wave).toBe(0);
    expect(morningOf('calm', 20).report.wave).toBe(0);
    expect(morningOf('calm', 40).report.wave).toBe(0);
  });

  it('the early flight before day 20 keeps the plain line, from day 20 names the wave', () => {
    const early = ready({ day: 19, credits: 1000 });
    leaveEarly(early);
    expect(shown(early.over)).toBe('Грузовой рейс ушёл ночью. Ты на борту. День 19.');
    const wave = ready({ day: 41, credits: 1000 });
    leaveEarly(wave);
    expect(shown(wave.over)).toBe('Грузовой рейс волны 2 ушёл ночью. Ты на борту. День 41.');
  });

  it('RU and EN have the same wave keys; RU has no "вы/вас/ваш" addressing', () => {
    expect(Object.keys(EN.evac)).toEqual(Object.keys(RU.evac));
    expect(Object.keys(EN.final)).toEqual(Object.keys(RU.final));
    expect(Object.keys(EN.ending.left)).toEqual(Object.keys(RU.ending.left));
    expect(JSON.stringify(RU)).not.toMatch(/(^|[^а-яё])([Вв]ы|[Вв]ас|[Вв]ам|[Вв]аш[а-я]*)([^а-яё]|$)/);
  });
});
