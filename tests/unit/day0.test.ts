// Day 0 (task 51): a scripted scene on top of an untouched day 1.
import { describe, expect, it } from 'vitest';
import { mainAction } from '../../src/actionbar';
import { appearanceFor } from '../../src/appearance';
import { DAY0, HOTSPOTS, PLAYABLE_MODES } from '../../src/data';
import {
  day0Ask, day0Check, day0Line, day0Next, day0Of, day0Refuse, day0Seed, day0Speaker, day0Steps, day0Take, skipDay0, startDay0,
} from '../../src/day0';
import { isLive } from '../../src/hotspots';
import { render, setLang } from '../../src/i18n';
import { mulberry32 } from '../../src/rng';
import { createGame, exportSave, importSave, importSaveCode, migrate, newGame, readSlot, saveSnapshot, setState, state } from '../../src/state';
import type { Day0Step, GameState, Mode } from '../../src/types';
import realDay42 from '../fixtures/finale/day42-real-dc2.txt?raw';

const fresh = (mode: Mode): GameState => {
  const game = createGame(mode, mulberry32(7));
  startDay0(game);
  return game;
};

/** Plays Day 0 to the end; returns the steps seen. */
function playThrough(game: GameState): Day0Step[] {
  const seen: Day0Step[] = [];
  for (let run = day0Of(game); run; run = day0Of(game)) {
    seen.push(run.s);
    const moved = run.s === 'check' ? day0Check(game) : run.s === 'haggle' ? day0Ask(game, DAY0.cap) : day0Next(game);
    if (!moved) {
      throw new Error(`stuck at ${run.s}`);
    }
  }
  return seen;
}

function at(step: Day0Step, mode: Mode = 'story'): GameState {
  const game = fresh(mode);
  game.d0 = { s: step };
  return game;
}

const withoutFlag = (game: GameState): string => {
  const copy = { ...game };
  delete copy.d0;
  return JSON.stringify(copy);
};

describe('Day 0: the steps', () => {
  it('story: Yakov, the check, the haggle, Grobov, "Обещал."', () => {
    const game = fresh('story');
    expect(playThrough(game)).toEqual(['yakov', 'check', 'found', 'tip', 'haggle', 'sold', 'grobov', 'ask', 'promise']);
    expect(game.d0).toBe('done');
  });

  it('calm: the same without Grobov', () => {
    const game = fresh('calm');
    expect(playThrough(game)).toEqual(['yakov', 'check', 'found', 'tip', 'haggle', 'sold', 'ask', 'promise']);
    expect(day0Steps('calm')).not.toContain('grobov');
  });

  it('"Дальше" does not jump over the check or the haggle', () => {
    for (const step of ['check', 'haggle'] as const) {
      const game = at(step);
      expect(day0Next(game)).toBe(false);
      expect(game.d0).toEqual({ s: step });
    }
  });

  it.each(day0Steps('story'))('"Пропустить" works at %s', step => {
    const game = at(step);
    expect(skipDay0(game)).toBe(true);
    expect(game.d0).toBe('skipped');
    expect(skipDay0(game)).toBe(false);
  });
});

describe('Day 0: the haggle', () => {
  it('a price over the ceiling and a refusal cost nothing, the sale is still there', () => {
    const game = at('haggle');
    const before = withoutFlag(game);
    day0Ask(game, DAY0.cap + 10);
    expect(game.d0).toEqual({ s: 'haggle', no: 'dear' });
    day0Refuse(game);
    expect(game.d0).toEqual({ s: 'haggle', no: 'refused' });
    for (let i = 0; i < 20; i++) {
      day0Refuse(game);
    }
    day0Take(game);
    expect(game.d0).toEqual({ s: 'sold', p: DAY0.offer });
    expect(withoutFlag(game)).toBe(before);
  });

  it.each([DAY0.offer, DAY0.offer + 20, DAY0.cap])('%i is accepted', price => {
    const game = at('haggle');
    day0Ask(game, price);
    expect(game.d0).toEqual({ s: 'sold', p: price });
  });

  it('the moves of another step do nothing', () => {
    const game = at('yakov');
    expect(day0Check(game) || day0Ask(game, 10) || day0Take(game) || day0Refuse(game)).toBe(false);
    expect(game.d0).toEqual({ s: 'yakov' });
  });
});

describe('Day 0: day 1 is the same game', () => {
  for (const mode of PLAYABLE_MODES) {
    it(`${mode}: passed = skipped = the start without Day 0, and the rng stands where it stood`, () => {
      const plainRng = mulberry32(42);
      const plain = JSON.stringify(createGame(mode, plainRng));

      const passedRng = mulberry32(42);
      const passed = createGame(mode, passedRng);
      startDay0(passed);
      playThrough(passed);

      const skippedRng = mulberry32(42);
      const skipped = createGame(mode, skippedRng);
      startDay0(skipped);
      skipDay0(skipped);

      expect(withoutFlag(passed)).toBe(plain);
      expect(withoutFlag(skipped)).toBe(plain);
      expect(passed.d0).toBe('done');
      expect(skipped.d0).toBe('skipped');
      const next = plainRng();
      expect(passedRng()).toBe(next);
      expect(skippedRng()).toBe(next);
    });
  }

  it.each(PLAYABLE_MODES)('newGame(%s) starts on Day 0; createGame (the sim) does not', mode => {
    newGame(mode);
    expect(state.d0).toEqual({ s: 'yakov' });
    expect(createGame(mode, mulberry32(1)).d0).toBeUndefined();
  });
});

describe('Day 0: saves', () => {
  it.each(day0Steps('story'))('a reload at %s comes back to the same step', step => {
    const game = at(step);
    const store = { getItem: () => JSON.stringify(saveSnapshot(game)), setItem: () => {} };
    expect(readSlot('story', store)?.d0).toEqual({ s: step });
    expect(importSave(exportSave(game))?.d0).toEqual({ s: step });
  });

  it.each(['done', 'skipped'] as const)('the flag "%s" survives a save', flag => {
    const game = fresh('story');
    game.d0 = flag;
    expect(importSave(exportSave(game))?.d0).toBe(flag);
  });

  it('a save from before Day 0 loads without it', () => {
    const migrated = migrate(JSON.parse(JSON.stringify(createGame('story', mulberry32(3)))));
    expect(migrated && day0Of(migrated)).toBeNull();
    expect(migrated && 'd0' in migrated).toBe(false);
  });

  it('day42-real loads without Day 0', async () => {
    const game = await importSaveCode(realDay42);
    expect(game?.day).toBe(42);
    expect(game && 'd0' in game).toBe(false);
  });

  it.each([null, 5, 'later', {}, { s: 'moon' }])('a value this build does not know (%j) is dropped', value => {
    const raw = { ...createGame('story', mulberry32(3)), d0: value as GameState['d0'] };
    const migrated = migrate(raw);
    expect(migrated && 'd0' in migrated).toBe(false);
  });
});

describe('Day 0: the screen rules', () => {
  const idle = { phase: 'idle' as const };

  it.each(day0Steps('story'))('%s has one main button and a line in both languages', step => {
    const game = at(step);
    expect(mainAction(game, idle, 'deal')).toMatchObject({ kind: 'button', action: expect.stringMatching(/^d0/) });
    for (const lang of ['ru', 'en'] as const) {
      expect(render(day0Line({ s: step }), lang)).not.toMatch(/day0\.|\{/);
    }
    setLang('ru');
  });

  it('while a figure walks the bar only waits', () => {
    expect(mainAction(at('yakov'), { phase: 'in' }, 'deal').kind).toBe('hint');
    expect(mainAction(at('grobov'), { phase: 'out' }, 'deal').kind).toBe('hint');
  });

  it('no hotspot of the shop is live', () => {
    setState(at('yakov'));
    expect(HOTSPOTS.filter(spot => isLive(spot, state, { phase: 'idle' }, 'mouse'))).toEqual([]);
  });

  it('the texts from the task, word for word', () => {
    expect(render(day0Line({ s: 'yakov' }), 'ru')).toBe('Ты, значит, его. Станции два месяца, а Гробов уже спрашивал, когда ты прилетишь.');
    expect(render(day0Line({ s: 'check' }), 'ru')).toBe('Плеер отца. Глянь, что с ним, прежде чем кому-то продавать.');
    expect(render(day0Line({ s: 'tip' }), 'ru')).toBe('Первую цену не бери. Отец никогда не брал.');
    expect(render(day0Line({ s: 'promise' }), 'ru')).toBe('Обещал.');
    expect(mainAction(at('ask'), idle, 'deal')).toMatchObject({ label: '«А тебе-то это зачем?»' });
  });

  it('three speakers with three looks; Yakov and the buyer are people', () => {
    const seeds = (['yakov', 'haggle', 'grobov'] as const).map(step => day0Seed({ s: step }));
    expect(new Set(seeds).size).toBe(3);
    expect(appearanceFor(DAY0.yakovSeed).kind).toBe('human');
    expect(appearanceFor(DAY0.buyerSeed).kind).toBe('human');
    expect(day0Speaker('sold')).toBe('buyer');
  });
});
