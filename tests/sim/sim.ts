// =====================================================================
//  sim.ts — the balance bot (Patch A, task 22). Plays whole games of the
//  story mode with the game's own pure rules (economy.ts) and a seeded
//  rng, so one seed is one and the same game. No Node APIs here: run.ts
//  is the command line, tests/unit/sim.test.ts the quick smoke test.
// =====================================================================
import { DEBT, deviceFor, DEVICES, FAME, ITEM_TYPES, MARKET, RECIPES, START, VALUE } from '../../src/data';
import type { Device } from '../../src/data';
import {
  askBuyer, buyDevice, buySeat, callNextCustomer, devicePrice, canBuySeat, canCraft, canGoToJunkyard, craft, canVisitMarket, closeShop, customerLeaves, deferRent, dig,
  digIsLate, estimatedValue, evict, feedback, goHome, goToJunkyard, inspect, isPresentedBuyer, offerToSeller, sellerChecks, payEarly, payRent,
  leaveWaiting, payWithCollateral, perceivedChance, planCollateral, presentItem, sleepUntilMorning, throwAway, useWorkbench, visitMarket, waitingFinds,
  chooseLast, flyByTicket, isLastEvening, showsTicketFlight, ticketUnlocked,
  bulkPrice, bulkStock, canSellBatch, sellBatch, setDiscount, toggleCart, canLeaveEarly, finalTier, leaveEarly, seatPrice,
} from '../../src/economy';
import { chooseEvent, choiceEnabled, eventDue, notInTime } from '../../src/events';
import type { ChoiceId } from '../../src/events';
import type { FinalTier } from '../../src/economy';
import { mulberry32 } from '../../src/rng';
import type { Rng } from '../../src/rng';
import { createGame } from '../../src/state';
import type { BuyerCustomer, Ending, GameState, Item, SellerCustomer, WholesaleCustomer } from '../../src/types';

/** How a bot plays. */
export interface Strategy {
  name: string;
  /** Inspects all three checks before haggling (costs patience). */
  inspects: boolean;
  /** Buys only up to this share of its estimate. */
  buyShare: number;
  /** Asks the highest price whose gut feeling is at least this. */
  sellChance: number;
  /** Digs past midnight too (the junkyard v3: no drone, the bots dig until midnight, greedy beyond). */
  digsLate: boolean;
  /**
   * Keeps this much over the next payment (money to buy stock), pays the rest off the debt early.
   * An early payment lowers the debt, not the weekly payment, which still grows by 250:
   * a small reserve leaves the shop without stock and the bot evicted (300 → ~60%, 1000 → ~29%).
   */
  reserve: number;
  /** Builds whatever the recipes allow in the evening, the dearest build first. */
  crafts: boolean;
  /**
   * Task 43, the check devices it buys in the morning, in this order, up to `deviceLevel`, level 1 of all
   * before level 2, only while the debt is open (after it the money goes to the seat). A bot that does not
   * inspect still makes the free checks of its level-1 devices. `devicesCareful`: only when the payment and
   * DEVICE_RESERVE stay covered after the purchase; else as soon as the money is there.
   */
  devices: readonly Device[];
  deviceLevel: number;
  devicesCareful: boolean;
  /**
   * Task 50: keeps the father's ticket and flies by it on the first open evening when the forecast says "not in time"
   * (else on the last evening, without a seat). 'hoard' also stops paying the debt early once the ticket is kept.
   */
  ticket?: 'run' | 'hoard';
}

/** Task 43: `npm run sim -- --no-devices` switches the device purchases off (the payback comparison). */
export const SIM_OPTIONS: { devices: boolean; give: Device[]; events: boolean; ticket: ChoiceId | null } = { devices: true, give: [], events: true, ticket: null };

/** Task 49: `--ticket a|b|c` forces the choice at "Father's ticket" (null — the bot picks by worth): the comparison of keeping, refusing and selling. */

/** Task 46: heat price in credits when a bot weighs an event choice (greedy does not mind the heat much). */
const EVENT_HEAT_PRICE = 150;
const EVENT_HEAT_PRICE_GREEDY = 30;

/** What the state is worth to a bot weighing an event choice: credits, the stock at its estimate, the seat, minus the heat. */
function eventWorth(state: GameState, heatPrice: number): number {
  const stock = state.inv.reduce((sum, item) => sum + estimatedValue(item), 0);
  return state.credits + stock + (state.seat ? seatPrice(state.day) : 0) - state.debt - heatPrice * state.heat;
}

/** Task 46: the bot meets today's story event and takes the choice that leaves the state worth most (the first on a tie). */
function playEvent(state: GameState, strategy: Strategy, rng: Rng): void {
  const event = SIM_OPTIONS.events ? eventDue(state) : null;
  if (!event) {
    return;
  }
  if (event.id === 'ticket' && SIM_OPTIONS.ticket) {
    chooseEvent(state, event.id, SIM_OPTIONS.ticket, rng);
    return;
  }
  if (event.id === 'ticket' && strategy.ticket) {
    chooseEvent(state, event.id, 'a', rng);
    return;
  }
  const heatPrice = strategy.name === 'greedy' ? EVENT_HEAT_PRICE_GREEDY : EVENT_HEAT_PRICE;
  let best: { id: ChoiceId; worth: number } | null = null;
  for (const choice of event.choices) {
    if (!choiceEnabled(state, choice)) {
      continue;
    }
    const trial = structuredClone(state);
    chooseEvent(trial, event.id, choice.id, mulberry32(1));
    const worth = eventWorth(trial, heatPrice);
    if (!best || worth > best.worth) {
      best = { id: choice.id, worth };
    }
  }
  if (best) {
    chooseEvent(state, event.id, best.id, rng);
  }
}
/**
 * What a careful buyer keeps over the payment after a device. Not `reserve`: the bots pay everything over
 * payment + reserve off the debt every evening, so with it they could buy only once the debt is closed.
 */
const DEVICE_RESERVE = 300;
/** Task 44: no device after this day — too late to pay itself back before the shuttle (day 60). */
const DEVICE_LAST_DAY = 40;
/** Task 44: not in the first week — the first money goes to the stock and the first payment. */
const DEVICE_FIRST_DAY = 8;
/** All three devices in the order the bots buy them: the serial reader checks three categories. */
const ALL_DEVICES: readonly Device[] = ['serial', 'scan', 'diag'];

export const STRATEGIES: Record<string, Strategy> = {
  /** As in tasks 15–17: buys ≤ 75% of the estimate, sells at ≥ 60%, digs until midnight. */
  careful: { name: 'careful', inspects: true, buyShare: 0.75, sellChance: 0.6, digsLate: false, reserve: 1000, crafts: false, devices: ALL_DEVICES, deviceLevel: 1, devicesCareful: true },
  /**
   * "Like the owner" (balance 17.11): calibrated to the owner's playtest on debt 25 000 — by day 36
   * ~46% of the debt paid off at ~370 credits a day net (the bot: 46.2%, 354 a day; before the
   * buyer flow followed the stock). Buys cheap (≤ 50% of the estimate, no inspection), sells at
   * ≥ 35%, builds whatever the recipes allow, digs until midnight. The balance is tuned on it.
   */
  // task 43 → 44: owner buys every level while the payment + DEVICE_RESERVE stay covered (the rule of task 43);
  // with «знание = деньги» the free checks pay (owner 81.8% vs 78.5% without devices, level 1 pays back 115%)
  owner: { name: 'owner', inspects: false, buyShare: 0.5, sellChance: 0.35, digsLate: false, reserve: 1000, crafts: true, devices: ALL_DEVICES, deviceLevel: 2, devicesCareful: true },
  /** Task 50: the owner who keeps the father's ticket and flies by it when not in time. */
  runner: { name: 'runner', inspects: false, buyShare: 0.5, sellChance: 0.35, digsLate: false, reserve: 1000, crafts: true, devices: ALL_DEVICES, deviceLevel: 2, devicesCareful: true, ticket: 'run' },
  /** Task 50, the exploit probe: the runner who stops paying the debt early and takes the cash on board. */
  hoarder: { name: 'hoarder', inspects: false, buyShare: 0.5, sellChance: 0.35, digsLate: false, reserve: 1000, crafts: true, devices: ALL_DEVICES, deviceLevel: 2, devicesCareful: true, ticket: 'hoard' },
  /** Takes risks: no inspection, buys up to 95%, sells at ≥ 40%, digs past midnight too (all six digs). */
  greedy: { name: 'greedy', inspects: false, buyShare: 0.95, sellChance: 0.4, digsLate: true, reserve: 150, crafts: false, devices: ALL_DEVICES, deviceLevel: 2, devicesCareful: false },
};

/**
 * Task 38, when a bot with a seat leaves: 'day60' — the last shuttle (as before), 'asap' — the
 * early cargo flight on the evening the seat is bought.
 */
export type LeavePolicy = 'day60' | 'asap';

/** One played game. */
export interface GameResult {
  /** Task 38: credits on board (after the ramp) and the patrol's toll, for the 'left' ending; else null / 0. */
  board: number | null;
  toll: number;
  seed: number;
  ending: Ending | null;
  /** Last day reached. */
  day: number;
  /** Day the debt reached 0, or null. */
  debtClosedDay: number | null;
  /** Credits at the end of each week (days 7, 14…), while the game lasted. */
  weeklyCredits: number[];
  /** Debt at the end of each week. */
  weeklyDebt: number[];
  /** Items bought from sellers and sold to buyers. */
  bought: number;
  sold: number;
  /** Debt and credits on the evening of CHECK_DAY (the owner's playtest point), if reached. */
  checkDay: { debt: number; credits: number } | null;
  /** Items in the stock each morning (task 35: the junkyard fills the stock). */
  morningStock: number[];
  /** Junkyard visits, items brought home and their estimated value (their real worth: realValue). */
  junkVisits: number;
  junkFinds: number;
  junkValue: number;
  /** Task 36: credits from ordinary sales and from the wholesaler, items sold to him, his visits. */
  saleIncome: number;
  bulkIncome: number;
  bulkSold: number;
  bulkVisits: number;
  /** Junkyard finds sold (to anyone) within a week of being dug up. */
  junkSoldInWeek: number;
  /** Task 42: the fame at the end of each week, on the morning of FAME_CHECK_DAY (null if not reached), customers of each day. */
  weeklyFame: number[];
  fameCheck: number | null;
  dayCustomers: number[];
  /** Task 43: credits spent on the check devices, the days of the purchases, credits − debt at the end ("net worth"). */
  devSpend: number;
  devDays: number[];
  netEnd: number;
  /** Task 49: the choice at "Father's ticket" ('a' | 'b' | 'c'), 'skipped' if the condition never held, null — no such record. */
  ticket: string | null;
  /** Task 50: the patrol took the ticket; the day of departure (seat or ticket). */
  ticketLost: boolean;
  leftOn: number | null;
}

/** Task 42: the anti-spiral check — is the fame below the start on this morning? */
export const FAME_CHECK_DAY = 30;

/** The owner's playtest (16.11) stopped on day 36: the owner strategy is calibrated there. */
export const CHECK_DAY = 36;

/** What one game counts while it is played (the rules return the bought item; a sale empties a stock slot). */
interface Tally {
  bought: number; sold: number; junkVisits: number; junkFinds: number; junkValue: number;
  saleIncome: number; bulkIncome: number; bulkSold: number; bulkVisits: number; junkSoldInWeek: number;
  devSpend: number; devDays: number[];
  /** Day each junkyard find was dug up, by uid (the "sold within a week" metric). */
  dugOn: Map<number, number>;
}

/** An item left the stock as a sale: counts a junkyard find sold within a week. */
function noteSale(state: GameState, item: Item, tally: Tally): void {
  const day = tally.dugOn.get(item.uid);
  if (day !== undefined && state.day - day <= 7) {
    tally.junkSoldInWeek++;
  }
}

const PRICE_STEP = 5;

/** What an item is really worth (its true condition, defect and AI), as the rules value it: the junkyard metric. */
const realValue = (item: Item): number => ITEM_TYPES[item.t].basePrice * (VALUE.conditionFloor + VALUE.conditionSpan * item.cond / 100)
  * (item.defect ? VALUE.defectMult : 1) * (item.infected ? VALUE.infectedMult : 1);

/** The bot never lets the counter run forever: a visitor gets this many tries. */
const MAX_TRIES = 12;

function handleSeller(state: GameState, customer: SellerCustomer, strategy: Strategy, rng: Rng, tally: Tally): void {
  // task 41: the checks of the item's category, as at the counter (none for chem and household);
  // task 43: a bot that does not inspect still makes the checks its level-1 devices make for free
  sellerChecks(customer)
    .filter(check => strategy.inspects || state.dev[deviceFor(customer.item.t, check)] >= DEVICES.freeLevel)
    .forEach(check => inspect(state, check));
  const item = customer.item;
  const estimate = estimatedValue(item);
  const limit = Math.floor(estimate * strategy.buyShare);
  const affordable = Math.max(0, state.credits - state.owed);
  // task 44: a known risk is in the estimate (and the price drops on the reveal): the bot decides by the money
  if (limit <= 0) {
    customerLeaves(state);
    return;
  }
  let price = Math.min(limit, Math.round(estimate * 0.5));
  for (let tries = 0; state.cust === customer && tries < MAX_TRIES; tries++) {
    if (customer.ask <= limit && customer.ask <= affordable) {
      tally.bought += offerToSeller(state, customer.ask, rng) ? 1 : 0;
      return;
    }
    if (price > affordable) {
      break;
    }
    tally.bought += offerToSeller(state, price, rng) ? 1 : 0;
    price = Math.min(limit, price + Math.max(PRICE_STEP, Math.round(estimate * 0.05)));
  }
  if (state.cust === customer) {
    customerLeaves(state);
  }
}

/** The highest price whose gut feeling is at least `chance`. */
function bestAsk(customer: BuyerCustomer, chance: number): number {
  if (!isPresentedBuyer(customer)) {
    return 0;
  }
  let price = customer.offer;
  while (perceivedChance(customer, price + PRICE_STEP) >= chance) {
    price += PRICE_STEP;
  }
  return price;
}

function handleBuyer(state: GameState, customer: BuyerCustomer, strategy: Strategy, rng: Rng, tally: Tally): void {
  const stock = state.inv.filter(item => item.t === customer.want).sort((a, b) => b.cond - a.cond);
  if (!stock.length) {
    customerLeaves(state);
    return;
  }
  presentItem(state, stock[0].uid);
  const stocked = state.inv.length;
  const credits = state.credits;
  for (let tries = 0; state.cust === customer && tries < MAX_TRIES; tries++) {
    askBuyer(state, bestAsk(customer, strategy.sellChance), rng);
  }
  tally.sold += stocked - state.inv.length;
  if (state.inv.length < stocked) {
    tally.saleIncome += state.credits - credits;
    noteSale(state, stock[0], tally);
  }
  if (state.cust === customer) {
    customerLeaves(state);
  }
}

/** Fills the wholesaler's basket with `off` discount: the cheapest items first (the most items leave the shelf). */
function fillCart(state: GameState, customer: WholesaleCustomer, off: number): void {
  customer.cart.slice().forEach(uid => toggleCart(state, uid));
  if (customer.off !== off) {
    setDiscount(state, off || customer.off);
  }
  for (const item of bulkStock(state, customer).sort((a, b) => bulkPrice(a) - bulkPrice(b))) {
    toggleCart(state, item.uid); // refuses what does not fit the budget or the batch
  }
}

/** Task 36: sells a batch; takes −10% when fewer than two items fit without it. */
function handleWholesaler(state: GameState, customer: WholesaleCustomer, tally: Tally): void {
  tally.bulkVisits++;
  fillCart(state, customer, 0);
  if (customer.cart.length < 2) {
    fillCart(state, customer, 10);
  }
  if (!canSellBatch(state)) {
    customerLeaves(state);
    return;
  }
  const credits = state.credits;
  const items = sellBatch(state);
  tally.bulkIncome += state.credits - credits;
  tally.bulkSold += items.length;
  tally.sold += items.length;
  items.forEach(item => noteSale(state, item, tally));
}

function handleLandlord(state: GameState): void {
  if (state.credits >= state.owed) {
    payRent(state);
  } else if (!state.deferred) {
    deferRent(state);
  } else if (planCollateral(state).ok) {
    payWithCollateral(state);
  } else {
    evict(state);
  }
}

/** Task 43: the morning purchases of the check devices by the strategy's rule; the days go to the tally. */
function buyDevices(state: GameState, strategy: Strategy, tally: Tally): void {
  if (!SIM_OPTIONS.devices || state.debt <= 0 || state.day < DEVICE_FIRST_DAY || state.day > DEVICE_LAST_DAY) {
    return;
  }
  for (let level = 0; level < strategy.deviceLevel; level++) {
    for (const device of strategy.devices) {
      const price = devicePrice(state, device);
      const keep = strategy.devicesCareful ? state.owed + DEVICE_RESERVE : 0;
      if (state.dev[device] === level && price !== null && state.credits - price >= keep && buyDevice(state, device)) {
        tally.devSpend += price;
        tally.devDays.push(state.day);
      }
    }
  }
}

function playShop(state: GameState, strategy: Strategy, rng: Rng, tally: Tally): void {
  buyDevices(state, strategy, tally);
  while (!state.over && callNextCustomer(state, rng)) {
    const customer = state.cust;
    if (customer?.kind === 'sell') {
      handleSeller(state, customer, strategy, rng, tally);
    } else if (customer?.kind === 'buy') {
      handleBuyer(state, customer, strategy, rng, tally);
    } else if (customer?.kind === 'rent') {
      handleLandlord(state);
    } else if (customer?.kind === 'bulk') {
      handleWholesaler(state, customer, tally);
    }
  }
  if (!state.over) {
    closeShop(state);
  }
}

/** Fixes a defect and purges AI where the parts allow: such items sell for far more. */
function useBench(state: GameState): void {
  const worth = (item: Item): boolean => item.defect || item.infected;
  for (const item of state.inv.filter(worth)) {
    if (item.infected) {
      useWorkbench(state, item.uid, 'purge');
    }
    if (item.defect) {
      useWorkbench(state, item.uid, 'fix');
    }
  }
}

/** Recipe indexes, the dearest build first. */
const BUILDS = RECIPES.map((recipe, index) => ({ index, price: ITEM_TYPES[recipe.out].basePrice }))
  .sort((a, b) => b.price - a.price).map(build => build.index);

function buildAll(state: GameState, rng: Rng): void {
  for (const index of BUILDS) {
    while (canCraft(state, RECIPES[index]) && craft(state, index, rng)) {
      // builds again while the parts last
    }
  }
}

/** The backpack is full and a find waits: throw out the cheapest in the backpack while the waiting one is worth more. */
function keepBestFinds(state: GameState): void {
  for (let next = waitingFinds(state)[0]; next; next = waitingFinds(state)[0]) {
    const cheapest = state.inv.filter(item => state.junk?.f.includes(item.uid)).sort((a, b) => realValue(a) - realValue(b))[0];
    if (!cheapest || realValue(cheapest) >= realValue(next)) {
      leaveWaiting(state);
      return;
    }
    throwAway(state, cheapest.uid);
  }
}

function playEvening(state: GameState, strategy: Strategy, rng: Rng, tally: Tally, leave: LeavePolicy): void {
  useBench(state);
  if (strategy.crafts) {
    buildAll(state, rng);
  }
  if (state.parts < 6 && canVisitMarket(state) && state.credits - MARKET.price >= state.owed) {
    visitMarket(state);
  }
  if (canGoToJunkyard(state)) {
    goToJunkyard(state, rng);
    while (state.junk && state.junk.d > 0) {
      if (!strategy.digsLate && digIsLate(state)) {
        break;
      }
      dig(state, rng);
      keepBestFinds(state);
    }
    const finds = state.inv.filter(item => state.junk?.f.includes(item.uid));
    finds.forEach(item => tally.dugOn.set(item.uid, state.day));
    tally.junkVisits++;
    tally.junkFinds += finds.length;
    tally.junkValue += finds.reduce((sum, item) => sum + realValue(item), 0);
    goHome(state);
  }
  useBench(state);
  if (strategy.crafts) {
    buildAll(state, rng);
  }
  if (strategy.ticket && showsTicketFlight(state)) {
    if (ticketUnlocked(state) && notInTime(state) && flyByTicket(state, rng) === 'flew') {
      return;
    }
    if (isLastEvening(state)) {
      chooseLast(state, 'ticket');
    }
  }
  // early payment: everything over the next payment and a reserve
  const surplus = state.credits - state.owed - strategy.reserve;
  const hoards = strategy.ticket === 'hoard' && state.evFlags.ticket === 'keep';
  if (state.debt > 0 && surplus > 0 && !hoards) {
    payEarly(state, surplus);
  }
  if (canBuySeat(state)) {
    buySeat(state);
  }
  if (leave === 'asap' && canLeaveEarly(state)) {
    leaveEarly(state);
  }
}

/** Plays one story game to its end (or the shuttle day). */
export function playGame(seed: number, strategy: Strategy, leave: LeavePolicy = 'day60'): GameResult {
  return playGameWithState(seed, strategy, leave).result;
}

/** The same, with the final game state (its log tells how the game went). */
export function playGameWithState(seed: number, strategy: Strategy, leave: LeavePolicy = 'day60'): { result: GameResult; state: GameState } {
  const rng = mulberry32(seed);
  const state = createGame('story', rng);
  // task 44: `--give serial,scan` — these devices at level 1 from day 1, for free (what the knowledge alone is worth)
  SIM_OPTIONS.give.forEach(device => { state.dev[device] = DEVICES.freeLevel; });
  const result: GameResult = {
    seed, board: null, toll: 0, ending: null, day: 1, debtClosedDay: null, weeklyCredits: [], weeklyDebt: [], bought: 0, sold: 0, checkDay: null, morningStock: [],
    junkVisits: 0, junkFinds: 0, junkValue: 0, saleIncome: 0, bulkIncome: 0, bulkSold: 0, bulkVisits: 0, junkSoldInWeek: 0,
    weeklyFame: [], fameCheck: null, dayCustomers: [], devSpend: 0, devDays: [], netEnd: 0, ticket: null, ticketLost: false, leftOn: null,
  };
  const tally: Tally = { ...result, devDays: [], dugOn: new Map() };
  while (!state.over && state.day <= DEBT.shuttleDay) {
    result.morningStock.push(state.inv.length);
    result.dayCustomers.push(state.cn);
    if (state.day === FAME_CHECK_DAY) {
      result.fameCheck = state.fame;
    }
    playShop(state, strategy, rng, tally);
    if (!state.over) {
      playEvening(state, strategy, rng, tally, leave);
    }
    if (result.debtClosedDay === null && state.debt === 0) {
      result.debtClosedDay = state.day;
    }
    if (state.day === CHECK_DAY && !state.over) {
      result.checkDay = { debt: state.debt, credits: state.credits };
    }
    if (state.day % DEBT.periodDays === 0) {
      result.weeklyCredits.push(state.credits);
      result.weeklyDebt.push(state.debt);
      result.weeklyFame.push(state.fame);
    }
    if (!state.over) {
      sleepUntilMorning(state, rng);
      playEvent(state, strategy, rng);
    }
    feedback.floats.length = 0; // nobody shows the floating numbers here
  }
  for (const key of ['bought', 'sold', 'junkVisits', 'junkFinds', 'junkValue', 'saleIncome', 'bulkIncome', 'bulkSold', 'bulkVisits', 'junkSoldInWeek', 'devSpend'] as const) {
    result[key] = tally[key];
  }
  result.devDays = tally.devDays;
  result.netEnd = state.credits - state.debt;
  result.ticket = state.events.ticket ?? null;
  result.ticketLost = state.evFlags.ticket === 'lost';
  result.leftOn = state.lv ?? null;
  result.ending = state.ending;
  result.day = state.day;
  if (state.ending === 'left' || state.ending === 'ticket') {
    result.board = state.credits;
    result.toll = state.st.toll ?? 0;
  }
  return { result, state };
}

const mean = (values: number[]): number | null => values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
const perUnit = (total: number, units: number): number | null => units ? Math.round(10 * total / units) / 10 : null;
const share = (part: number, total: number): number => Math.round(1000 * part / total) / 10;
/** The p-th percentile (nearest rank) of the values, or null. */
const percentile = (values: number[], p: number): number | null => {
  if (!values.length) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p / 100 * sorted.length) - 1))];
};
const median = (values: number[]): number | null => {
  if (!values.length) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

/** Averages over many games. */
export interface SimSummary {
  strategy: string;
  games: number;
  /** % of games per ending. */
  endings: Record<'left' | 'ticket' | 'stayed' | 'evicted', number>;
  /** Task 50: % of the games that flew at all (seat or ticket), % of the ticket attempts that failed, % of the flights by the day of departure. */
  flew: number;
  ticketFailed: number | null;
  flewByDay: Record<string, number>;
  /** Average day the debt was closed (games that closed it), and how many did. */
  debtClosedDay: number | null;
  debtClosedShare: number;
  /** Average day of eviction. */
  evictedDay: number | null;
  /** Average weekly gain (credits earned + debt paid off), weeks 1…8. */
  weeklyGain: number | null;
  /** Items bought per item sold (the owner's playtest: 4 to 1). */
  buysPerSale: number | null;
  /** On the evening of CHECK_DAY (games still going): share of the start debt paid off, %… */
  checkDayClosed: number | null;
  /** …and the net pace, credits a day: debt paid off plus credits gained since the start. */
  checkDayPace: number | null;
  /** Median day the debt was closed (games that closed it). */
  debtClosedMedian: number | null;
  /** Average credits and debt at the end of week 1, 2… (over the games still going). */
  weeklyCredits: (number | null)[];
  weeklyDebt: (number | null)[];
  /** Average stock in the morning, items (over all mornings of all games). */
  morningStock: number | null;
  /** Average junkyard visit: items brought home and their estimated value, credits. */
  findsPerVisit: number | null;
  valuePerVisit: number | null;
  /** Task 36: average income a week from ordinary sales and from the wholesaler, credits. */
  saleIncomeWeek: number | null;
  bulkIncomeWeek: number | null;
  /** The wholesaler's share of the income from sales (ordinary + wholesale), % (PM 19.11: ≤ ~25). */
  bulkShare: number | null;
  /** Wholesaler visits and items sold to him per game. */
  bulkVisits: number | null;
  bulkItems: number | null;
  /** Share of junkyard finds sold within a week of being dug up, %. */
  junkSoldInWeek: number | null;
  /** Task 38, the games that left: credits on board p25 / median / p75, the tiers (% of them), the departure day. */
  board: { p25: number | null; median: number | null; p75: number | null };
  tiers: Record<FinalTier, number | null>;
  leftDay: number | null;
  /** The ramp check: % of the games that left paid the patrol, and the average toll of those who paid. */
  rampShare: number | null;
  rampToll: number | null;
  /** Task 42: average fame at the end of week 1, 2…; % of the games on day FAME_CHECK_DAY below the start fame; customers a day (avg / min). */
  weeklyFame: (number | null)[];
  fameBelowStart: number | null;
  customersAvg: number | null;
  customersMin: number | null;
  /** Task 43: average spent on the devices a game; the average day of the 1st…6th purchase; credits − debt at the end. */
  devSpend: number | null;
  devDays: (number | null)[];
  netEnd: number | null;
  /** Task 49: % of the games that met "Father's ticket" (a/b/c, not skipped), the choices among them, % that left among those who met it / did not. */
  ticket: { shown: number | null; a: number | null; b: number | null; c: number | null; leftShown: number | null; leftNot: number | null };
}

/** Credits earned plus debt paid off, per full week played. */
function gainPerWeek(result: GameResult): number {
  const weeks = result.weeklyCredits.length;
  const credits = result.weeklyCredits[weeks - 1] - START.credits;
  const debtPaid = DEBT.start - result.weeklyDebt[weeks - 1];
  return (credits + debtPaid) / weeks;
}

function ticketFailed(results: GameResult[]): number | null {
  const lost = results.filter(r => r.ticketLost).length;
  const tries = lost + results.filter(r => r.ending === 'ticket').length;
  return tries ? share(lost, tries) : null;
}

function flewByDay(results: GameResult[]): Record<string, number> {
  const flights = results.flatMap(r => r.leftOn === null ? [] : [r.leftOn]);
  const buckets: [string, (day: number) => boolean][] = [['<55', d => d < 55], ['55–57', d => d >= 55 && d <= 57], ['58–59', d => d >= 58 && d <= 59], ['день 60', d => d >= 60]];
  return Object.fromEntries(buckets.map(([name, test]) => [name, share(flights.filter(test).length, results.length)]));
}

function ticketSummary(results: GameResult[]): SimSummary['ticket'] {
  const shown = results.filter(r => r.ticket === 'a' || r.ticket === 'b' || r.ticket === 'c');
  const others = results.filter(r => !shown.includes(r));
  const among = (choice: string): number | null => shown.length ? share(shown.filter(r => r.ticket === choice).length, shown.length) : null;
  const left = (group: GameResult[]): number | null => group.length ? share(group.filter(r => r.ending === 'left' || r.ending === 'ticket').length, group.length) : null;
  return { shown: share(shown.length, results.length), a: among('a'), b: among('b'), c: among('c'), leftShown: left(shown), leftNot: left(others) };
}

export function summarize(strategy: string, results: GameResult[]): SimSummary {
  const count = (ending: Ending): number => results.filter(r => r.ending === ending).length;
  const closed = results.filter(r => r.debtClosedDay !== null);
  const weeks = Math.max(0, ...results.map(r => r.weeklyCredits.length));
  const checked = results.flatMap(r => r.checkDay ? [r.checkDay] : []);
  const bought = results.reduce((sum, r) => sum + r.bought, 0);
  const sold = results.reduce((sum, r) => sum + r.sold, 0);
  const visits = results.reduce((sum, r) => sum + r.junkVisits, 0);
  const finds = results.reduce((sum, r) => sum + r.junkFinds, 0);
  const left = results.filter(r => r.board !== null);
  const boards = left.map(r => r.board!);
  const paid = left.filter(r => r.toll > 0);
  const tierShare = (tier: FinalTier): number | null => left.length ? share(boards.filter(b => finalTier(b) === tier).length, left.length) : null;
  const fameChecked = results.flatMap(r => r.fameCheck === null ? [] : [r.fameCheck]);
  const week = (pick: (r: GameResult) => number[], i: number): number | null =>
    mean(results.filter(r => pick(r).length > i).map(r => pick(r)[i]));
  return {
    strategy,
    games: results.length,
    flew: share(count('left') + count('ticket'), results.length),
    ticketFailed: ticketFailed(results),
    flewByDay: flewByDay(results),
    endings: { left: share(count('left'), results.length), ticket: share(count('ticket'), results.length), stayed: share(count('stayed'), results.length), evicted: share(count('evicted'), results.length) },
    debtClosedDay: mean(closed.map(r => r.debtClosedDay!)),
    debtClosedShare: share(closed.length, results.length),
    evictedDay: mean(results.filter(r => r.ending === 'evicted').map(r => r.day)),
    weeklyGain: mean(results.filter(r => r.weeklyCredits.length > 0).map(gainPerWeek)),
    buysPerSale: sold ? Math.round(10 * bought / sold) / 10 : null,
    checkDayClosed: checked.length ? share(checked.reduce((sum, c) => sum + DEBT.start - c.debt, 0), checked.length * DEBT.start) : null,
    checkDayPace: mean(checked.map(c => (DEBT.start - c.debt + c.credits - START.credits) / CHECK_DAY)),
    debtClosedMedian: median(closed.map(r => r.debtClosedDay!)),
    weeklyCredits: Array.from({ length: weeks }, (_, i) => week(r => r.weeklyCredits, i)),
    weeklyDebt: Array.from({ length: weeks }, (_, i) => week(r => r.weeklyDebt, i)),
    morningStock: perUnit(results.reduce((sum, r) => sum + r.morningStock.reduce((a, b) => a + b, 0), 0), results.reduce((sum, r) => sum + r.morningStock.length, 0)),
    findsPerVisit: perUnit(results.reduce((sum, r) => sum + r.junkFinds, 0), visits),
    valuePerVisit: visits ? Math.round(results.reduce((sum, r) => sum + r.junkValue, 0) / visits) : null,
    saleIncomeWeek: mean(results.map(r => r.saleIncome * 7 / r.day)),
    bulkIncomeWeek: mean(results.map(r => r.bulkIncome * 7 / r.day)),
    bulkShare: share(results.reduce((sum, r) => sum + r.bulkIncome, 0), results.reduce((sum, r) => sum + r.saleIncome + r.bulkIncome, 0)),
    bulkVisits: perUnit(results.reduce((sum, r) => sum + r.bulkVisits, 0), results.length),
    bulkItems: perUnit(results.reduce((sum, r) => sum + r.bulkSold, 0), results.length),
    junkSoldInWeek: finds ? share(results.reduce((sum, r) => sum + r.junkSoldInWeek, 0), finds) : null,
    board: { p25: percentile(boards, 25), median: median(boards), p75: percentile(boards, 75) },
    tiers: { poor: tierShare('poor'), ok: tierShare('ok'), rich: tierShare('rich') },
    leftDay: mean(left.map(r => r.day)),
    rampShare: left.length ? share(paid.length, left.length) : null,
    rampToll: mean(paid.map(r => r.toll)),
    weeklyFame: Array.from({ length: weeks }, (_, i) => week(r => r.weeklyFame, i)),
    fameBelowStart: fameChecked.length ? share(fameChecked.filter(fame => fame < FAME.start).length, fameChecked.length) : null,
    customersAvg: perUnit(results.reduce((sum, r) => sum + r.dayCustomers.reduce((a, b) => a + b, 0), 0), results.reduce((sum, r) => sum + r.dayCustomers.length, 0)),
    customersMin: results.length ? Math.min(...results.flatMap(r => r.dayCustomers)) : null,
    devSpend: mean(results.map(r => r.devSpend)),
    devDays: Array.from({ length: 6 }, (_, i) => mean(results.filter(r => r.devDays.length > i).map(r => r.devDays[i]))),
    netEnd: mean(results.map(r => r.netEnd)),
    ticket: ticketSummary(results),
  };
}

/** The debt numbers the grid search tries (a part of DEBT). */
export type Balance = Record<'start' | 'paymentStep' | 'seatBase' | 'seatPerDay', number>;

/**
 * Runs `play` with other debt numbers. DEBT is a constant of the game, so the bot swaps its fields
 * for the run and puts them back after; only the simulator does this, the game never changes DEBT.
 */
export function withBalance<T>(balance: Balance, play: () => T): T {
  const debt = DEBT as unknown as Balance;
  const saved: Balance = { start: DEBT.start, paymentStep: DEBT.paymentStep, seatBase: DEBT.seatBase, seatPerDay: DEBT.seatPerDay };
  Object.assign(debt, balance);
  try {
    return play();
  } finally {
    Object.assign(debt, saved);
  }
}

/** Plays `seeds` games (seeds 1…N) with one strategy. */
export function runSim(seeds: number, strategy: Strategy, leave: LeavePolicy = 'day60'): SimSummary {
  const results = Array.from({ length: seeds }, (_, i) => playGame(i + 1, strategy, leave));
  return summarize(strategy.name, results);
}
