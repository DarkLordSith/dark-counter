// Yakov (task 54): the name instead of "the mechanic", the slips and the ticket lines, the father's player in the ending.
import { afterEach, describe, expect, it } from 'vitest';
import { chooseEvent, yakovPlayerKey, yakovReturnsPlayer } from '../../src/events';
import { setLang, t } from '../../src/i18n';
import { EN } from '../../src/lang/en';
import { RU } from '../../src/lang/ru';
import { mulberry32 } from '../../src/rng';
import { newGame, state } from '../../src/state';

afterEach(() => setLang('ru'));

function playedStory(): void {
  newGame('story');
  state.d0 = 'done';
}

describe('the line in the ending window', () => {
  it('shows for every ending, eviction too, when Day 0 was played and nothing broke with Yakov', () => {
    playedStory();
    expect(yakovReturnsPlayer(state)).toBe(true);
  });

  it('is absent for each condition on its own', () => {
    playedStory();
    state.d0 = 'skipped';
    expect(yakovReturnsPlayer(state)).toBe(false);
    state.d0 = undefined;
    expect(yakovReturnsPlayer(state)).toBe(false);

    newGame('calm');
    state.d0 = 'done';
    expect(yakovReturnsPlayer(state)).toBe(false);

    playedStory();
    state.evFlags.mechanicLeft = true;
    expect(yakovReturnsPlayer(state)).toBe(false);

    playedStory();
    state.evFlags.mechanicGone = true;
    expect(yakovReturnsPlayer(state)).toBe(false);

    playedStory();
    state.evFlags.ticket = 'sold';
    expect(yakovReturnsPlayer(state)).toBe(false);
  });

  it('other ticket choices do not hide it', () => {
    playedStory();
    state.evFlags.ticket = 'keep';
    expect(yakovReturnsPlayer(state)).toBe(true);
  });

  it('has the text in both languages', () => {
    expect(t('yakov.player')).toContain('Плеер отца');
    setLang('en');
    expect(t('yakov.player')).toContain('Yakov');
  });
});

describe('the nickname line (task 55)', () => {
  it('with the nickname only after the player heard it; no flag (an old save) — without', () => {
    playedStory();
    expect(state.evFlags.heardSpare).toBeUndefined();
    expect(yakovPlayerKey(state)).toBe('yakov.playerPlain');
    state.evFlags.heardSpare = true;
    expect(yakovPlayerKey(state)).toBe('yakov.player');
  });

  it('the flag is set by the ticket scene only: mechanic1c (the slip) and other events do not set it', () => {
    playedStory();
    chooseEvent(state, 'mechanic1', 'c', mulberry32(1));
    expect(state.evFlags.heardSpare).toBeUndefined();
    chooseEvent(state, 'mechanic1c', 'a', mulberry32(1));
    expect(state.evFlags.heardSpare).toBeUndefined();
    expect(yakovPlayerKey(state)).toBe('yakov.playerPlain');
    chooseEvent(state, 'ticket', 'a', mulberry32(1));
    expect(state.evFlags.heardSpare).toBe(true);
    expect(yakovPlayerKey(state)).toBe('yakov.player');
  });

  it('the plain line has no nickname, in both languages', () => {
    expect(t('yakov.playerPlain')).not.toContain('Запасной');
    setLang('en');
    expect(t('yakov.playerPlain')).not.toContain('Spare');
  });
});

describe('Ring B (task 55)', () => {
  it('the station is "Кольцо Б" / "Ring B" in the lang files: no "ярус Б"', () => {
    const all = JSON.stringify(RU);
    expect(all).not.toMatch(/ярус\w* Б/i);
    expect(RU.day0.ticker).toBe('Кольцо Б. Лавка отца.');
    expect(EN.day0.ticker).toBe("Ring B. Your father's shop.");
    expect(RU.day0.line.check).toBe('Отцов. Глянь, что с ним, прежде чем кому-то продавать.');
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
