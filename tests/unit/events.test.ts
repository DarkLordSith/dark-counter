// Task 46: story events — the window, one a day, the record, the consequences, the save.
import { afterEach, describe, expect, it } from 'vitest';
import { chooseEvent, choiceEnabled, EVENTS, eventDue, eventsMorning } from '../../src/events';
import type { ChoiceId, EventId } from '../../src/events';
import { seatPrice } from '../../src/economy';
import { mulberry32 } from '../../src/rng';
import { actorReset, migrate } from '../../src/state';
import type { SavedGame } from '../../src/types';
import { EN } from '../../src/lang/en';
import { RU } from '../../src/lang/ru';
import realDay42 from '../fixtures/finale/day42-real-dc2.txt?raw';
import { importSaveCode } from '../../src/state';
import { makeItem, makeState } from './helpers';

afterEach(() => actorReset());
const rng = mulberry32(7);

describe('which event is due', () => {
  it('only inside its window, at most one a day, once', () => {
    const game = makeState({ day: 5 });
    expect(eventDue(game)?.id).toBe('courier');
    expect(chooseEvent(game, 'courier', 'b', rng)).not.toBeNull();
    expect(eventDue(game)).toBeNull(); // the same day: none
    game.day = 6;
    expect(eventDue(game)).toBeNull(); // already seen: not again
    expect(chooseEvent(game, 'courier', 'a', rng)).toBeNull();
    expect(game.events.courier).toBe('b');
    expect(eventDue(makeState({ day: 3 }))).toBeNull();
    expect(eventDue(makeState({ day: 7 }))).toBeNull();
  });

  it('a whole run: every event shows up at most once, in its window', () => {
    const game = makeState({ day: 1, seat: true, inv: [makeItem('chip', { infected: true })] });
    const seen: Record<string, number> = {};
    for (let day = 1; day <= 60; day++) {
      game.day = day;
      eventsMorning(game, rng);
      const due = eventDue(game);
      if (due) {
        expect(day).toBeGreaterThanOrEqual(due.window[0]);
        expect(day).toBeLessThanOrEqual(due.window[1]);
        seen[due.id] = (seen[due.id] ?? 0) + 1;
        chooseEvent(game, due.id, 'b', rng);
      }
    }
    expect(Object.values(seen).every(n => n === 1)).toBe(true);
    expect(Object.keys(seen)).toHaveLength(EVENTS.length);
  });

  it('a window that ended unseen is recorded as "skipped"', () => {
    const game = makeState({ day: 7 });
    eventsMorning(game, rng);
    expect(game.events.courier).toBe('skipped');
    expect(game.events.mechanic1).toBeUndefined();
    game.day = 11;
    eventsMorning(game, rng);
    expect(game.events.mechanic1).toBe('skipped');
  });

  it('E9 "list" is not shown without a seat, and is skipped when the window ends', () => {
    expect(eventDue(makeState({ day: 56, seat: false }))?.id).not.toBe('list');
    expect(eventDue(makeState({ day: 56, seat: true }))?.id).toBe('list');
    const game = makeState({ day: 59, seat: false });
    eventsMorning(game, rng);
    expect(game.events.list).toBe('skipped');
  });

  it('E7 "chip" needs a stock item with the AI risk', () => {
    expect(eventDue(makeState({ day: 38, inv: [makeItem('chip')] }))).toBeNull();
    expect(eventDue(makeState({ day: 38, inv: [makeItem('chip', { infected: true })] }))?.id).toBe('chip');
  });

  it('there are no events in "Без таймера"', () => {
    const game = makeState({ day: 5, mode: 'calm' });
    expect(eventDue(game)).toBeNull();
    eventsMorning(game, rng);
    expect(game.events).toEqual({});
  });
});

describe('consequences', () => {
  const choose = (game: ReturnType<typeof makeState>, id: EventId, choice: ChoiceId) => chooseEvent(game, id, choice, rng);

  it('E1: hiding adds heat and a rare item the next morning; calling security lowers heat', () => {
    const game = makeState({ day: 5, heat: 2 });
    choose(game, 'courier', 'a');
    expect(game.heat).toBe(3);
    expect(game.inv).toHaveLength(0);
    eventsMorning(game, rng);
    expect(game.inv).toHaveLength(1);
    expect(game.inv[0].rare).toBe(true);
    eventsMorning(game, rng);
    expect(game.inv).toHaveLength(1); // paid once
    const other = makeState({ day: 5, heat: 2 });
    choose(other, 'courier', 'c');
    expect(other.heat).toBe(1);
  });

  it('rewards are parts of the weekly payment', () => {
    const game = makeState({ day: 9, rent: 400, credits: 0 });
    choose(game, 'mechanic1', 'b');
    expect(game.credits).toBe(100); // small: 25%
    const ticket = makeState({ day: 14, rent: 400, credits: 0 });
    choose(ticket, 'ticket', 'c');
    expect(ticket.credits).toBe(200); // medium: 50%
    expect(ticket.evFlags).toMatchObject({ ticket: 'sold', grobovFavor: 1 });
    const job = makeState({ day: 32, rent: 400, credits: 0 });
    choose(job, 'grobovJob', 'c');
    expect(job.credits).toBe(400); // large: 100%
  });

  it('E4: signing up costs a small fee and its button is grey without the money', () => {
    const poor = makeState({ day: 20, rent: 400, credits: 50 });
    const sign = EVENTS.find(event => event.id === 'wave1')!.choices[0];
    expect(choiceEnabled(poor, sign)).toBe(false);
    expect(choose(poor, 'wave1', 'a')).toBeNull();
    expect(poor.events.wave1).toBeUndefined();
    const rich = makeState({ day: 20, rent: 400, credits: 500 });
    choose(rich, 'wave1', 'a');
    expect(rich.credits).toBe(400);
    expect(rich.evFlags.onList).toBe(true);
  });

  it('E5 "agree" pays and skips E8; E8 shows otherwise', () => {
    const sold = makeState({ day: 26, rent: 400, credits: 0 });
    choose(sold, 'agent', 'a');
    expect(sold.credits).toBe(200);
    sold.day = 46;
    expect(eventDue(sold)).toBeNull();
    eventsMorning(sold, rng);
    sold.day = 48;
    eventsMorning(sold, rng);
    expect(sold.events.mechanic2).toBe('skipped');
    expect(eventDue(makeState({ day: 46 }))?.id).toBe('mechanic2');
  });

  it('E7: shut it off removes the AI risk, sell as is removes the item for money', () => {
    const off = makeState({ day: 38, inv: [makeItem('chip', { infected: true })] });
    choose(off, 'chip', 'a');
    expect(off.inv[0].infected).toBe(false);
    const sell = makeState({ day: 38, credits: 0, inv: [makeItem('chip', { infected: true })] });
    choose(sell, 'chip', 'c');
    expect(sell.inv).toHaveLength(0);
    expect(sell.credits).toBeGreaterThan(0);
    const listen = makeState({ day: 38, inv: [makeItem('chip', { infected: true })] });
    choose(listen, 'chip', 'b');
    expect(listen.inv[0].infected).toBe(true);
    expect(listen.evFlags.heardChip).toBe(true);
  });

  it('E9: giving the seat away or selling it takes it; selling pays the price of the day', () => {
    const gift = makeState({ day: 56, seat: true, credits: 0 });
    choose(gift, 'list', 'a');
    expect(gift).toMatchObject({ seat: false, credits: 0 });
    const sale = makeState({ day: 56, seat: true, credits: 0 });
    choose(sale, 'list', 'c');
    expect(sale).toMatchObject({ seat: false, credits: seatPrice(56) });
  });
});

describe('texts and save', () => {
  it('RU and EN have the same event keys', () => {
    expect(Object.keys(EN.ev)).toEqual(Object.keys(RU.ev));
    for (const id of Object.keys(RU.ev) as (keyof typeof RU.ev)[]) {
      expect(Object.keys(EN.ev[id])).toEqual(Object.keys(RU.ev[id]));
    }
    expect(Object.keys(RU.ev)).toEqual(EVENTS.map(event => event.id));
  });

  it('an old save migrates with empty events and flags', () => {
    const old = { ...makeState({ day: 30 }) } as Partial<SavedGame>;
    delete old.events;
    delete old.evFlags;
    const game = migrate(old as SavedGame)!;
    expect(game.events).toEqual({});
    expect(game.evFlags).toEqual({});
  });

  it('the day 42 fixture loads and takes the story from there', async () => {
    const result = await importSaveCode(realDay42.trim());
    expect(result).toBeTruthy();
  });
});
