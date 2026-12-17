// Yakov (task 54): the name instead of "the mechanic", the slips and the ticket lines, the father's player in the ending.
import { afterEach, describe, expect, it } from 'vitest';
import { yakovReturnsPlayer } from '../../src/events';
import { setLang, t } from '../../src/i18n';
import { EN } from '../../src/lang/en';
import { RU } from '../../src/lang/ru';
import { newGame, state } from '../../src/state';
import type { Ending } from '../../src/types';

afterEach(() => setLang('ru'));

function playedStory(): void {
  newGame('story');
  state.d0 = 'done';
}

describe('the line in the ending window', () => {
  it('shows for every ending but eviction when Day 0 was played and nothing broke with Yakov', () => {
    playedStory();
    const endings: Ending[] = ['left', 'stayed', 'betray', 'takeover', 'ticket'];
    for (const ending of endings) {
      expect(yakovReturnsPlayer(state, ending)).toBe(true);
    }
  });

  it('is absent for each condition on its own', () => {
    playedStory();
    expect(yakovReturnsPlayer(state, 'evicted')).toBe(false);

    state.d0 = 'skipped';
    expect(yakovReturnsPlayer(state, 'left')).toBe(false);
    state.d0 = undefined;
    expect(yakovReturnsPlayer(state, 'left')).toBe(false);

    newGame('calm');
    state.d0 = 'done';
    expect(yakovReturnsPlayer(state, 'left')).toBe(false);

    playedStory();
    state.evFlags.mechanicLeft = true;
    expect(yakovReturnsPlayer(state, 'left')).toBe(false);

    playedStory();
    state.evFlags.mechanicGone = true;
    expect(yakovReturnsPlayer(state, 'left')).toBe(false);

    playedStory();
    state.evFlags.ticket = 'sold';
    expect(yakovReturnsPlayer(state, 'left')).toBe(false);
  });

  it('other ticket choices do not hide it', () => {
    playedStory();
    state.evFlags.ticket = 'keep';
    expect(yakovReturnsPlayer(state, 'ticket')).toBe(true);
  });

  it('has the text in both languages', () => {
    expect(t('yakov.player')).toContain('Плеер отца');
    setLang('en');
    expect(t('yakov.player')).toContain('Yakov');
  });
});

describe('the name in the story texts', () => {
  const stories = (dict: typeof RU | typeof EN): string[] => Object.values(dict.ev).flatMap(ev => Object.values(ev).filter((x): x is string => typeof x === 'string'));

  it('no bare "механик" left, except the father\'s own words in the ticket scene', () => {
    const ru = stories(RU).filter(text => /механик/i.test(text));
    expect(ru).toHaveLength(1);
    expect(ru[0]).toContain('у нормального механика');
    const en = stories(EN).filter(text => /mechanic/i.test(text));
    expect(en).toHaveLength(1);
    expect(en[0]).toContain('a proper mechanic');
  });

  it('mechanic1c has the slip, the ticket has Spare before the choice and the answer after "sell"', () => {
    expect(RU.ev.mechanic1c.text).toContain('Он меня звал… неважно.');
    expect(RU.ev.ticket.text).toContain('Он звал меня Запасным.');
    expect(RU.ev.ticket.text).toContain('Ну вот. Присматриваю.');
    expect(RU.ev.ticket.lc).toContain('Значит, плохой из меня запасной.');
    expect(EN.ev.ticket.text).toContain('Spare');
    expect(EN.ev.mechanic2.title).toBe("Yakov's advice");
    expect(RU.ev.mechanic2.title).toBe('Совет Якова');
  });
});
