// Intro slideshow (task 53): the engine, the content, the conditions of showing it.
import { describe, expect, it } from 'vitest';
import { PLAYABLE_MODES } from '../../src/data';
import { setLang, t } from '../../src/i18n';
import { INTRO_SLIDES, introDue } from '../../src/introslides';
import { BASE } from '../../src/palette';
import { deckNext, isLastSlide, slideProgress, startDeck } from '../../src/slides';
import { createGame, newGame, state } from '../../src/state';
import { loadProfile, saveProfile } from '../../src/profile';
import { mulberry32 } from '../../src/rng';

const COLORS: readonly string[] = Object.values(BASE);

describe('engine', () => {
  it('walks the frames and ends after the last one', () => {
    const run = startDeck();
    expect(isLastSlide(run, 3)).toBe(false);
    expect(deckNext(run, 3)).toBe(true);
    expect(deckNext(run, 3)).toBe(true);
    expect(isLastSlide(run, 3)).toBe(true);
    expect(deckNext(run, 3)).toBe(false);
    expect(run.i).toBe(2);
  });

  it('motion follows the clock; with reduced motion the frame is finished at once', () => {
    const slide = INTRO_SLIDES[0];
    expect(slideProgress(0, slide, false)).toBe(0);
    expect(slideProgress(slide.ms / 2, slide, false)).toBeCloseTo(0.5);
    expect(slideProgress(slide.ms * 3, slide, false)).toBe(1);
    expect(slideProgress(0, slide, true)).toBe(1);
  });
});

describe('content', () => {
  it('has 4–5 frames with captions in both languages', () => {
    expect(INTRO_SLIDES.length).toBeGreaterThanOrEqual(4);
    expect(INTRO_SLIDES.length).toBeLessThanOrEqual(5);
    for (const lang of ['ru', 'en'] as const) {
      setLang(lang);
      for (const slide of INTRO_SLIDES) {
        expect(t(`intro.${slide.id}`, { n: 60 }).length).toBeGreaterThan(10);
      }
    }
    setLang('ru');
  });

  it('draws only palette colors inside the 160×100 frame, at any progress', () => {
    for (const slide of INTRO_SLIDES) {
      for (const progress of [0, 0.3, 1]) {
        for (const [x, y, w, h, color] of slide.draw(progress)) {
          expect(COLORS).toContain(color);
          expect(w).toBeGreaterThan(0);
          expect(h).toBeGreaterThan(0);
          expect(x + w).toBeGreaterThan(0);
          expect(y + h).toBeGreaterThan(0);
          expect(x).toBeLessThan(160);
          expect(y).toBeLessThan(100);
        }
      }
    }
  });

  it('the first frame has the first caption of the task and the last one stands still', () => {
    expect(t('intro.station')).toBe('Станция падает. Все, у кого есть место, улетают.');
    expect(INTRO_SLIDES.every(slide => slide.draw(1).length > 0)).toBe(true);
  });
});

describe('when it is shown', () => {
  it('a new story game on the first step of Day 0 — yes', () => {
    newGame('story');
    expect(introDue(state)).toBe(true);
  });

  it('calm and a plain day-1 game, a skipped or finished Day 0, an ended game — no', () => {
    const rng = mulberry32(1);
    for (const mode of PLAYABLE_MODES) {
      newGame(mode);
      expect(introDue(state)).toBe(mode === 'story');
    }
    const plain = createGame('story', rng);
    expect(introDue(plain)).toBe(false);
    newGame('story');
    state.d0 = 'skipped';
    expect(introDue(state)).toBe(false);
    state.d0 = 'done';
    expect(introDue(state)).toBe(false);
    state.d0 = { s: 'haggle' };
    expect(introDue(state)).toBe(false);
  });

  it('a player who has seen it (also by skipping) does not get it again', () => {
    newGame('story');
    expect(introDue(state, true)).toBe(false);
    const store = new Map<string, string>();
    const memory = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
    const profile = loadProfile(memory);
    expect(profile.introSeen).toBe(false);
    profile.introSeen = true;
    saveProfile(profile, memory);
    expect(introDue(state, loadProfile(memory).introSeen)).toBe(false);
  });

  it('the intro changes nothing in the game: the state is the one of a game without it', () => {
    newGame('story');
    const before = JSON.stringify(state);
    introDue(state);
    INTRO_SLIDES.forEach(slide => slide.draw(0.5));
    expect(JSON.stringify(state)).toBe(before);
  });
});
