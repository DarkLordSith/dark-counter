// First-time hints from Yakov (task 52).
import { describe, expect, it } from 'vitest';
import { LANDLORD_SEED, PLAYABLE_MODES } from '../../src/data';
import { skipDay0, startDay0 } from '../../src/day0';
import { closeHint, HINT_IDS, startHints, syncHints } from '../../src/hints';
import type { HintScreen } from '../../src/hints';
import { render, tx } from '../../src/i18n';
import { loadProfile, saveProfile } from '../../src/profile';
import { mulberry32 } from '../../src/rng';
import { createGame, createItem, exportSave, importSave, importSaveCode, migrate, newGame, state } from '../../src/state';
import type { GameState, HintId, Item } from '../../src/types';
import realDay42 from '../fixtures/finale/day42-real-dc2.txt?raw';

const screen = (over: Partial<HintScreen> = {}): HintScreen => ({ enabled: true, busy: false, hold: false, figure: { phase: 'idle' }, ...over });

/** A game where nothing has happened yet: no goods, no money for a device. */
function quiet(): GameState {
  const game = createGame('story', mulberry32(5));
  game.inv = [];
  game.credits = 0;
  startHints(game);
  return game;
}

const item = (game: GameState, risk: 'stolen' | 'defect'): Item =>
  createItem(game, 'comm', { cond: 50, stolen: risk === 'stolen', defect: risk === 'defect', infected: false, known: true }, mulberry32(1));

const MOMENTS: Record<HintId, (game: GameState) => void> = {
  payment: game => {
    game.cust = { kind: 'rent', name: 'Гробов', seed: LANDLORD_SEED, msg: '', pat: 0, max: 0, done: {} };
  },
  stolen: game => {
    game.inv.push(item(game, 'stolen'));
  },
  broken: game => {
    game.inv.push(item(game, 'defect'));
  },
  evening: game => {
    game.phase = 'evening';
  },
  device: game => {
    game.credits = 5000;
  },
};

describe('hints: each comes up at its moment, once', () => {
  it('nothing happened — no hint', () => {
    const game = quiet();
    expect(syncHints(game, screen())).toBe(false);
    expect(game.hn).toEqual({ seen: [] });
  });

  it.each(HINT_IDS)('%s: shown, closed by a tap, never again', id => {
    const game = quiet();
    MOMENTS[id](game);
    expect(syncHints(game, screen())).toBe(true);
    expect(game.hn?.now).toBe(id);
    expect(closeHint(game)).toBe(true);
    expect(syncHints(game, screen())).toBe(false);
    expect(game.hn).toEqual({ seen: [id] });
  });

  it('a risk that is not known yet is no moment', () => {
    const game = quiet();
    MOMENTS.stolen(game);
    MOMENTS.broken(game);
    game.inv.forEach(thing => {
      thing.k = { cond: true, serial: false, flaw: false };
    });
    expect(syncHints(game, screen())).toBe(false);
  });

  it('a stolen item on the counter is one once checked, not while the seller walks in', () => {
    const game = quiet();
    game.cust = { kind: 'sell', name: 'x', seed: 1, msg: '', pat: 3, max: 3, done: {}, item: item(game, 'stolen'), ask: 100, min: 50 } as GameState['cust'];
    expect(syncHints(game, screen({ figure: { phase: 'in' } }))).toBe(false);
    syncHints(game, screen());
    expect(game.hn?.now).toBe('stolen');
  });

  it('Grobov still walking in is no moment', () => {
    const game = quiet();
    MOMENTS.payment(game);
    expect(syncHints(game, screen({ figure: { phase: 'in' } }))).toBe(false);
  });

  it('the moment passed while the hint was up: it goes and counts as seen', () => {
    const game = quiet();
    MOMENTS.evening(game);
    syncHints(game, screen());
    game.phase = 'shop';
    expect(syncHints(game, screen())).toBe(true);
    expect(game.hn).toEqual({ seen: ['evening'] });
  });
});

describe('hints: one at a time', () => {
  it('a hint whose moment passed gives its place to the next one at once', () => {
    const game = quiet();
    MOMENTS.device(game);
    syncHints(game, screen());
    MOMENTS.evening(game);
    expect(syncHints(game, screen())).toBe(true);
    expect(game.hn).toEqual({ seen: ['device'], now: 'evening' });
  });

  it('a second moment waits for the first hint to be closed', () => {
    const game = quiet();
    MOMENTS.evening(game);
    syncHints(game, screen());
    MOMENTS.broken(game);
    syncHints(game, screen());
    expect(game.hn?.now).toBe('evening');
  });

  it('and does not come up on the closing tap itself, only after the next move', () => {
    const game = quiet();
    MOMENTS.stolen(game);
    MOMENTS.broken(game);
    syncHints(game, screen());
    closeHint(game);
    syncHints(game, screen({ hold: true }));
    expect(game.hn?.now).toBeUndefined();
    syncHints(game, screen());
    expect(game.hn?.now).toBe('broken');
  });

  it('while another window is open the hint waits', () => {
    const game = quiet();
    MOMENTS.broken(game);
    expect(syncHints(game, screen({ busy: true }))).toBe(false);
    syncHints(game, screen());
    expect(game.hn?.now).toBe('broken');
  });

  it('a hint already up is not spent under a window', () => {
    const game = quiet();
    MOMENTS.evening(game);
    syncHints(game, screen());
    game.phase = 'shop';
    expect(syncHints(game, screen({ busy: true }))).toBe(false);
    expect(game.hn).toEqual({ seen: [], now: 'evening' });
  });

  it('nothing comes up in the junkyard: the heap is under the card', () => {
    const game = quiet();
    MOMENTS.broken(game);
    game.where = 'junk';
    expect(syncHints(game, screen())).toBe(false);
  });
});

describe('hints: the switch, Day 0, the end', () => {
  it('switched off: none comes up, a shown one goes without being spent; on again — it is back', () => {
    const game = quiet();
    MOMENTS.broken(game);
    syncHints(game, screen());
    expect(syncHints(game, screen({ enabled: false }))).toBe(true);
    expect(game.hn).toEqual({ seen: [] });
    syncHints(game, screen());
    expect(game.hn?.now).toBe('broken');
  });

  it('the switch is kept in the profile, on by default', () => {
    const data = new Map<string, string>();
    const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
    const profile = loadProfile(store);
    expect(profile.hints).toBe(true);
    profile.hints = false;
    saveProfile(profile, store);
    expect(loadProfile(store).hints).toBe(false);
  });

  it('none during Day 0, the first one after it', () => {
    const game = quiet();
    MOMENTS.broken(game);
    startDay0(game);
    expect(syncHints(game, screen())).toBe(false);
    skipDay0(game);
    syncHints(game, screen());
    expect(game.hn?.now).toBe('broken');
  });

  it('none after the end', () => {
    const game = quiet();
    MOMENTS.broken(game);
    game.over = 'x';
    expect(syncHints(game, screen())).toBe(false);
  });
});

describe('hints: saves and balance', () => {
  it.each(PLAYABLE_MODES)('newGame(%s) has hints; createGame (the sim) does not', mode => {
    newGame(mode);
    expect(state.hn).toEqual({ seen: [] });
    expect(createGame(mode, mulberry32(1)).hn).toBeUndefined();
  });

  it('only `hn` changes', () => {
    const game = quiet();
    MOMENTS.device(game);
    const before = JSON.stringify({ ...game, hn: null });
    syncHints(game, screen());
    closeHint(game);
    expect(JSON.stringify({ ...game, hn: null })).toBe(before);
  });

  it('seen and shown survive a save', () => {
    const game = quiet();
    game.hn = { seen: ['evening'], now: 'broken' };
    expect(importSave(exportSave(game))?.hn).toEqual({ seen: ['evening'], now: 'broken' });
  });

  it('a save from before has no hints, whatever happens in it', () => {
    const raw = createGame('story', mulberry32(3));
    const game = migrate(JSON.parse(JSON.stringify(raw)));
    expect(game?.hn).toBeUndefined();
    MOMENTS.broken(game!);
    expect(syncHints(game!, screen())).toBe(false);
  });

  it('day42-real loads without hints', async () => {
    const game = await importSaveCode(realDay42);
    expect(game && 'hn' in game).toBe(false);
  });

  it.each([
    [5, undefined],
    [{ seen: 3 }, undefined],
    [{ seen: ['broken', 'moon'], now: 'mars' }, { seen: ['broken'] }],
  ])('a strange value %j is cleaned up', (value, expected) => {
    const game = migrate({ ...createGame('story', mulberry32(3)), hn: value as unknown as GameState['hn'] });
    expect(game?.hn).toEqual(expected);
  });

  it.each(HINT_IDS)('%s has a text in both languages', id => {
    for (const lang of ['ru', 'en'] as const) {
      expect(render(tx(`tips.text.${id}`), lang)).not.toMatch(/tips\./);
    }
  });
});
