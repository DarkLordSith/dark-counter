// =====================================================================
//  events.ts — story events (task 46): a short scene on the morning of a day window, 2–3 choices.
//  Pure rules (task 21): `state` and `rng` are parameters, the screen only shows `eventDue` and calls `chooseEvent`.
//  Consequences go through what already exists (money, heat, a stock item); where there is no mechanic
//  yet the choice leaves only a log line and a flag in `state.evFlags` (the endings of п.7 will read them).
//  Story mode only. Reward sizes are drafts in parts of the weekly payment (PM recounts them by the sim).
// =====================================================================
import { DEBT, ITEM_TYPES, MAX_HEAT, RARE_FINDS, START, TICKET, VALUE } from './data';
import { itemRef, tx } from './i18n';
import type { Tx, TxParams } from './i18n';
import { pickRandom } from './rng';
import type { Rng } from './rng';
import { addLog, capPaymentByDebt, createItem, reduceDebt } from './state';
import type { GameState, Item } from './types';

/** Reward sizes in parts of the weekly payment (drafts). */
export const EVENT_REWARD = { small: 0.25, medium: 0.5, large: 1 } as const;

export type EventId = 'courier' | 'mechanic1' | 'mechanic1b' | 'mechanic1c' | 'ticket' | 'wave1' | 'agent' | 'grobovJob' | 'chip' | 'mechanic2' | 'list';
export type ChoiceId = 'a' | 'b' | 'c';

export interface EventChoice {
  id: ChoiceId;
  /** Applies the consequence; returns the parameters of the result line `ev.<id>.l<choice>`. */
  apply(state: GameState, rng: Rng): TxParams;
  /** A grey button when it returns false (not enough money). */
  enabled?(state: GameState): boolean;
  /** Money the choice asks for (shown in the button). */
  cost?(state: GameState): number;
}

export interface EventDef {
  id: EventId;
  /** First and last day of the window. */
  window: readonly [number, number];
  cond?(state: GameState): boolean;
  choices: readonly EventChoice[];
}

/** The weekly payment is the unit of the rewards. */
const reward = (state: GameState, size: keyof typeof EVENT_REWARD): number => Math.max(1, Math.round(state.rent * EVENT_REWARD[size]));
const give = (state: GameState, size: keyof typeof EVENT_REWARD): TxParams => {
  const n = reward(state, size);
  state.credits += n;
  return { n };
};
const heat = (state: GameState, by: number): void => {
  state.heat = Math.max(0, Math.min(MAX_HEAT, state.heat + by));
};
const setFlag = (state: GameState, key: string, value: number | string | boolean): void => {
  state.evFlags[key] = value;
};
const addFlag = (state: GameState, key: string, by: number): void => {
  state.evFlags[key] = (typeof state.evFlags[key] === 'number' ? (state.evFlags[key] as number) : 0) + by;
};
const none = (): TxParams => ({});

/** The first stock item with the AI risk (the chip of E7). */
const infectedItem = (state: GameState): Item | undefined => state.inv.find(item => item.infected);
/** The seat is sold at its price of the day. */
const seatValue = (state: GameState): number => DEBT.seatBase + DEBT.seatPerDay * state.day;
/** What an item fetches as it is: the clean price by its condition. */
const itemValue = (item: Item): number => Math.round(ITEM_TYPES[item.t].basePrice * (VALUE.conditionFloor + VALUE.conditionSpan * item.cond / 100));

/**
 * Task 49: the day the debt is forecast to close at the pace of the run so far (`state.day` — it is closed,
 * Infinity — never at this pace). Pace = debt paid off + credits gained, per day played: the weekly payments are
 * paid out of the income, so they are inside it. Money in hand counts against the debt. The sim uses the same function.
 */
export function debtForecast(state: GameState): number {
  if (state.debt <= 0) {
    return state.day;
  }
  const start = state.debt > DEBT.start ? DEBT.legacyStart : DEBT.start; // saves before the debt update start from legacyStart
  const days = Math.max(1, state.day - 1);
  const pace = (Math.max(0, start - state.debt) + state.credits - START.credits) / days;
  const need = state.debt - state.credits;
  if (need <= 0) {
    return state.day;
  }
  return pace > 0 ? state.day + Math.ceil(need / pace) : Infinity;
}

/** "Not in time": the debt is open and the forecast closes it later than the shuttle minus the margin. */
export const notInTime = (state: GameState): boolean =>
  state.debt > 0 && debtForecast(state) > DEBT.shuttleDay - TICKET.forecastMargin;

export const EVENTS: readonly EventDef[] = [
  {
    id: 'courier', window: [4, 6],
    choices: [
      { id: 'a', apply: state => { heat(state, 1); setFlag(state, 'courierPay', 1); return none(); } },
      { id: 'b', apply: none },
      { id: 'c', apply: state => { heat(state, -1); return none(); } },
    ],
  },
  {
    id: 'mechanic1', window: [8, 10],
    choices: [
      { id: 'a', apply: state => { setFlag(state, 'askedFather', true); return none(); } },
      { id: 'b', apply: state => give(state, 'small') },
      { id: 'c', apply: none },
    ],
  },
  {
    id: 'mechanic1b', window: [16, 18],
    choices: [
      { id: 'a', apply: state => { addFlag(state, 'mechanicTrust', 1); return none(); } },
      { id: 'b', apply: state => { setFlag(state, 'askedFather', true); return none(); } },
      { id: 'c', apply: none },
    ],
  },
  {
    id: 'mechanic1c', window: [23, 26],
    choices: [
      { id: 'a', apply: state => { setFlag(state, 'ticketHint', true); return none(); } },
      { id: 'b', apply: state => { addFlag(state, 'mechanicTrust', 1); return none(); } },
      { id: 'c', apply: state => { setFlag(state, 'refusedHelp', true); return none(); } },
    ],
  },
  {
    // E3′ (task 49): by the canon from day 30 and only for those who are not in time; the old save that played E3 on days 13–15 keeps its record.
    id: 'ticket', window: [30, 38],
    cond: notInTime,
    choices: [
      { id: 'a', apply: state => { setFlag(state, 'ticket', 'keep'); return none(); } },
      { id: 'b', apply: state => { setFlag(state, 'ticket', 'refuse'); setFlag(state, 'mechanicLeft', true); return none(); } },
      {
        id: 'c',
        apply: state => {
          const n = Math.round(state.debt * TICKET.sellShare);
          reduceDebt(state, n);
          capPaymentByDebt(state);
          setFlag(state, 'ticket', 'sold');
          addFlag(state, 'grobovFavor', 1);
          setFlag(state, 'mechanicTrust', 0);
          return { n };
        },
      },
    ],
  },
  {
    id: 'wave1', window: [20, 21],
    choices: [
      {
        id: 'a',
        cost: state => reward(state, 'small'),
        enabled: state => state.credits >= reward(state, 'small'),
        apply: state => { const n = reward(state, 'small'); state.credits -= n; setFlag(state, 'onList', true); return { n }; },
      },
      { id: 'b', apply: none },
      { id: 'c', apply: state => { heat(state, 1); setFlag(state, 'panic', true); return give(state, 'small'); } },
    ],
  },
  {
    id: 'agent', window: [25, 27],
    choices: [
      { id: 'a', apply: state => { setFlag(state, 'agent', 'sold'); return give(state, 'medium'); } },
      { id: 'b', apply: state => { heat(state, 1); return none(); } },
      { id: 'c', apply: state => { addFlag(state, 'grobovFavor', 1); return none(); } },
    ],
  },
  {
    id: 'grobovJob', window: [31, 33],
    choices: [
      { id: 'a', apply: state => { heat(state, 1); addFlag(state, 'grobovFavor', 1); return give(state, 'medium'); } },
      { id: 'b', apply: state => { setFlag(state, 'grobovCold', true); return none(); } },
      { id: 'c', apply: state => give(state, 'large') },
    ],
  },
  {
    id: 'chip', window: [37, 39],
    cond: state => !!infectedItem(state),
    choices: [
      {
        id: 'a',
        apply: state => {
          const item = infectedItem(state);
          if (item) {
            item.infected = false;
          }
          return { item: item ? itemRef(item.t) : '' };
        },
      },
      { id: 'b', apply: state => { setFlag(state, 'heardChip', true); return none(); } },
      {
        id: 'c',
        apply: state => {
          const item = infectedItem(state);
          if (!item) {
            return { item: '', n: 0 };
          }
          const n = itemValue(item);
          state.inv = state.inv.filter(other => other !== item);
          state.credits += n;
          return { item: itemRef(item.t), n };
        },
      },
    ],
  },
  {
    id: 'mechanic2', window: [45, 47],
    cond: state => state.evFlags.agent !== 'sold' && !state.evFlags.mechanicLeft,
    choices: [
      { id: 'a', apply: state => { addFlag(state, 'mechanicTrust', 1); return none(); } },
      { id: 'b', apply: none },
      { id: 'c', apply: state => { addFlag(state, 'grobovFavor', 1); setFlag(state, 'mechanicGone', true); return none(); } },
    ],
  },
  {
    id: 'list', window: [55, 58],
    cond: state => state.seat,
    choices: [
      { id: 'a', apply: state => { state.seat = false; setFlag(state, 'quietGood', true); return none(); } },
      { id: 'b', apply: none },
      { id: 'c', apply: state => { const n = seatValue(state); state.seat = false; state.credits += n; setFlag(state, 'seatSold', true); return { n }; } },
    ],
  },
];

/** Events are the story's: the shuttle mode only ("Без таймера" has none). */
const hasEvents = (state: GameState): boolean => state.mode === 'story';

/**
 * Today's event: the first one in the list whose window is open, without a record, with a true `cond`.
 * No more than one a day (the day of the last choice is `evFlags.evDay`).
 */
export function eventDue(state: GameState): EventDef | null {
  if (!hasEvents(state) || state.over || state.evFlags.evDay === state.day) {
    return null;
  }
  return EVENTS.find(event =>
    state.day >= event.window[0] && state.day <= event.window[1] && !state.events[event.id] && (!event.cond || event.cond(state))) ?? null;
}

/** Whether a choice can be taken now (the money for it). */
export const choiceEnabled = (state: GameState, choice: EventChoice): boolean => !choice.enabled || choice.enabled(state);

/** Applies a choice: records it, runs its consequence, writes one result line to the log. Returns the line, null for a wrong call. */
export function chooseEvent(state: GameState, id: EventId, choice: ChoiceId, rng: Rng): Tx | null {
  const event = EVENTS.find(def => def.id === id);
  const picked = event?.choices.find(item => item.id === choice);
  if (!event || !picked || state.events[id] || !choiceEnabled(state, picked)) {
    return null;
  }
  state.events[id] = choice;
  setFlag(state, 'evDay', state.day);
  if (id === 'ticket') {
    setFlag(state, 'heardSpare', true); // tasks 55–56: the nickname sounds only in the ticket scene (mechanic1c has just the slip)
  }
  const line = tx(`ev.${id}.l${choice}` as 'ev.courier.la', picked.apply(state, rng));
  addLog(state, line);
  return line;
}

/**
 * The morning's bookkeeping (called by `sleepUntilMorning`): an event whose window has ended without
 * a record is `skipped`; the courier of E1 pays with a rare item the morning after a "hide it".
 */
export function eventsMorning(state: GameState, rng: Rng): void {
  if (!hasEvents(state)) {
    return;
  }
  EVENTS.forEach(event => {
    if (state.day > event.window[1] && !state.events[event.id]) {
      state.events[event.id] = 'skipped';
    }
  });
  if (state.evFlags.courierPay === 1) {
    setFlag(state, 'courierPay', 0);
    const item = createItem(state, pickRandom(rng, RARE_FINDS), { stolen: false, rare: true }, rng);
    state.inv.push(item);
    addLog(state, tx('ev.courier.pay', { item: itemRef(item.t) }));
  }
}

/** Task 55: which line of the ending — with the nickname only for a player who heard it (an old save has no flag: without). */
export const yakovPlayerKey = (state: GameState): 'yakov.player' | 'yakov.playerPlain' =>
  state.evFlags.heardSpare === true ? 'yakov.player' : 'yakov.playerPlain';

/**
 * Task 54: Yakov hands over the father's player (an extra line of the ending window, not in the log or the save).
 * Only "Начало конца", only if Day 0 was played (not skipped), the shop was not evicted,
 * Yakov is still around (he did not leave over the ticket or vanish from the station) and the ticket was not sold to Grobov.
 */
export function yakovReturnsPlayer(state: GameState): boolean {
  const flags = state.evFlags;
  return state.mode === 'story' && state.d0 === 'done'
    && !flags.mechanicLeft && !flags.mechanicGone && flags.ticket !== 'sold';
}
