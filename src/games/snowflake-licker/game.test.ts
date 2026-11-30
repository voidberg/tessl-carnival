import { describe, expect, it } from 'vitest';
import { carols, theme } from '../../carnival';
import {
  CAROL_BONUS,
  GROUND_Y,
  KID_HALF_WIDTH,
  KID_SPEED,
  MITTENS,
  ROUND_TIME,
  SNOWFLAKES,
  SOUR_NOTE,
  TONGUE_RADIUS,
  TONGUE_Y,
  createSnowflake,
  createSoot,
  createState,
  fallSpeedFactor,
  flakeX,
  isLick,
  lick,
  moveKidTo,
  multiplier,
  step,
  tongueTip,
  walk,
  type SnowflakeLickerState,
} from './game';

const WIDTH = theme.canvas.width;
/** Always picks the same spot, so spawned flakes don't surprise a test. */
const fixed = () => 0.5;
const firstCarol = carols[0];

/** A state with no flakes due to appear for a while. */
function quietState(): SnowflakeLickerState {
  const state = createState();
  state.snowTimer = 1000;
  state.sootTimer = 1000;
  return state;
}

/** Puts the flake's middle right on the tip of the tongue. */
function onTongue(state: SnowflakeLickerState, size: 'big' | 'medium' | 'small' = 'medium') {
  const flake = createSnowflake(size, state.kid.x);
  flake.y = TONGUE_Y;
  return flake;
}

describe('snowflake licker', () => {
  it('starts with a full round, three mittens and the first carol', () => {
    const state = createState();
    expect(state.score).toBe(0);
    expect(state.streak).toBe(0);
    expect(state.mittens).toBe(MITTENS);
    expect(MITTENS).toBe(3);
    expect(state.timeLeft).toBe(ROUND_TIME);
    expect(state.carol).toBe(0);
    expect(state.note).toBe(0);
    expect(state.phase).toBe('playing');
  });

  describe('moving the kid', () => {
    it('walks left and right with the arrow keys', () => {
      const state = quietState();
      const startX = state.kid.x;
      walk(state, 1);
      step(state, 0.1, fixed);
      expect(state.kid.x).toBeCloseTo(startX + KID_SPEED * 0.1);
      walk(state, -1);
      step(state, 0.2, fixed);
      expect(state.kid.x).toBeCloseTo(startX - KID_SPEED * 0.1);
      walk(state, 0);
      step(state, 0.2, fixed);
      expect(state.kid.x).toBeCloseTo(startX - KID_SPEED * 0.1);
    });

    it('follows the mouse or a finger', () => {
      const state = createState();
      moveKidTo(state, 200);
      expect(state.kid.x).toBe(200);
    });

    it('keeps the kid on screen', () => {
      const state = quietState();
      moveKidTo(state, -500);
      expect(state.kid.x).toBe(KID_HALF_WIDTH);
      moveKidTo(state, WIDTH + 500);
      expect(state.kid.x).toBe(WIDTH - KID_HALF_WIDTH);
      walk(state, 1);
      for (let i = 0; i < 20; i++) step(state, 0.05, fixed);
      expect(state.kid.x).toBe(WIDTH - KID_HALF_WIDTH);
      walk(state, -1);
      for (let i = 0; i < 60; i++) step(state, 0.05, fixed);
      expect(state.kid.x).toBe(KID_HALF_WIDTH);
    });
  });

  describe('falling flakes', () => {
    it('makes small flakes fall faster than big ones', () => {
      expect(SNOWFLAKES.small.speed).toBeGreaterThan(SNOWFLAKES.medium.speed);
      expect(SNOWFLAKES.medium.speed).toBeGreaterThan(SNOWFLAKES.big.speed);
    });

    it('moves a flake down at its speed', () => {
      const state = quietState();
      state.kid.x = WIDTH - KID_HALF_WIDTH;
      const flake = createSnowflake('big', 100);
      state.flakes = [flake];
      const startY = flake.y;
      step(state, 0.1, fixed);
      expect(flake.y).toBeCloseTo(startY + SNOWFLAKES.big.speed * 0.1);
    });

    it('sways a snowflake side to side round its line as it falls', () => {
      const flake = createSnowflake('medium', 300);
      const xs: number[] = [];
      for (let i = 0; i < 40; i++) {
        flake.age = i * 0.1;
        xs.push(flakeX(flake));
      }
      expect(Math.min(...xs)).toBeLessThan(295);
      expect(Math.max(...xs)).toBeGreaterThan(305);
      for (const x of xs) expect(Math.abs(x - 300)).toBeLessThanOrEqual(20);
    });

    it('lets soot drift away from the chimney', () => {
      const state = quietState();
      state.kid.x = WIDTH - KID_HALF_WIDTH;
      const soot = createSoot(50);
      state.flakes = [soot];
      const startX = soot.x;
      step(state, 0.2, fixed);
      expect(soot.x).toBeCloseTo(startX + 10);
    });

    it('falls faster as the round goes on', () => {
      const state = createState();
      expect(fallSpeedFactor(state)).toBe(1);
      state.timeLeft = ROUND_TIME / 2;
      expect(fallSpeedFactor(state)).toBeGreaterThan(1);
      state.timeLeft = 0;
      expect(fallSpeedFactor(state)).toBeGreaterThan(1.25);
    });

    it('drops new snowflakes and soot as time passes', () => {
      const state = createState();
      state.kid.x = WIDTH - KID_HALF_WIDTH;
      for (let i = 0; i < 80; i++) step(state, 0.05, fixed);
      expect(state.flakes.some((f) => f.kind !== 'soot')).toBe(true);
      expect(state.flakes.some((f) => f.kind === 'soot')).toBe(true);
    });
  });

  describe('the lick hit test', () => {
    it('counts a flake on the tip of the tongue', () => {
      const state = createState();
      expect(isLick(state, onTongue(state))).toBe(true);
    });

    it('counts a flake just touching the tip, and not one just past it', () => {
      const state = createState();
      const tip = tongueTip(state);
      const flake = createSnowflake('small', tip.x);
      flake.y = tip.y - (flake.radius + TONGUE_RADIUS) + 0.5;
      expect(isLick(state, flake)).toBe(true);
      flake.y = tip.y - (flake.radius + TONGUE_RADIUS) - 0.5;
      expect(isLick(state, flake)).toBe(false);
    });

    it('misses a flake away to the side', () => {
      const state = createState();
      const flake = onTongue(state);
      flake.x += 80;
      expect(isLick(state, flake)).toBe(false);
    });

    it('licks a flake that falls onto the tongue, and removes it', () => {
      const state = quietState();
      const flake = onTongue(state);
      flake.y = TONGUE_Y - 30;
      state.flakes = [flake];
      for (let i = 0; i < 20; i++) step(state, 0.05, fixed);
      expect(state.flakes).toHaveLength(0);
      expect(state.score).toBe(SNOWFLAKES.medium.points);
    });
  });

  describe('scoring', () => {
    it('scores 10, 20 and 30 for big, medium and small flakes', () => {
      for (const [size, points] of [
        ['big', 10],
        ['medium', 20],
        ['small', 30],
      ] as const) {
        const state = createState();
        lick(state, onTongue(state, size));
        expect(state.score).toBe(points);
      }
    });

    it('adds a lick in a row to the streak', () => {
      const state = createState();
      lick(state, onTongue(state));
      lick(state, onTongue(state));
      expect(state.streak).toBe(2);
    });

    it('multiplies points by 1 + streak / 5, rounded down, up to 5×', () => {
      expect(multiplier(0)).toBe(1);
      expect(multiplier(4)).toBe(1);
      expect(multiplier(5)).toBe(2);
      expect(multiplier(9)).toBe(2);
      expect(multiplier(10)).toBe(3);
      expect(multiplier(20)).toBe(5);
      expect(multiplier(50)).toBe(5);
    });

    it('applies the multiplier to the lick that reaches it', () => {
      const state = createState();
      state.streak = 4;
      lick(state, onTongue(state, 'small'));
      expect(state.streak).toBe(5);
      expect(state.score).toBe(30 * 2);
    });

    it('caps the multiplier at 5×', () => {
      const state = createState();
      state.streak = 40;
      lick(state, onTongue(state, 'small'));
      expect(state.score).toBe(30 * 5);
    });

    it('ends the streak when a snowflake lands unlicked, without costing a mitten', () => {
      const state = quietState();
      state.streak = 7;
      state.kid.x = WIDTH - KID_HALF_WIDTH;
      const flake = createSnowflake('small', 100);
      flake.y = GROUND_Y - 1;
      state.flakes = [flake];
      step(state, 0.05, fixed);
      expect(state.flakes).toHaveLength(0);
      expect(state.streak).toBe(0);
      expect(state.mittens).toBe(MITTENS);
    });

    it('keeps the streak when soot lands unlicked', () => {
      const state = quietState();
      state.streak = 7;
      state.kid.x = WIDTH - KID_HALF_WIDTH;
      const soot = createSoot(0);
      soot.y = GROUND_Y - 1;
      state.flakes = [soot];
      step(state, 0.05, fixed);
      expect(state.flakes).toHaveLength(0);
      expect(state.streak).toBe(7);
    });
  });

  describe('the carol', () => {
    it('plays the next note of the carol on each lick', () => {
      const state = createState();
      lick(state, onTongue(state));
      lick(state, onTongue(state));
      lick(state, onTongue(state));
      expect(state.notesToPlay).toEqual(
        firstCarol.notes.slice(0, 3).map(({ note, beats }) => ({ note, beats, voice: 'bell' })),
      );
      expect(state.note).toBe(3);
    });

    it('moves on to the next carol when one finishes', () => {
      const state = createState();
      state.note = firstCarol.notes.length - 1;
      lick(state, onTongue(state));
      expect(state.notesToPlay.at(-1)?.note).toBe(firstCarol.notes.at(-1)?.note);
      expect(state.carol).toBe(1 % carols.length);
      expect(state.note).toBe(0);
      state.notesToPlay = [];
      lick(state, onTongue(state));
      expect(state.notesToPlay[0].note).toBe(carols[1 % carols.length].notes[0].note);
    });

    it('scores the bonus for a whole carol without soot', () => {
      const state = createState();
      state.note = firstCarol.notes.length - 1;
      lick(state, onTongue(state, 'big'));
      expect(state.score).toBe(10 + CAROL_BONUS);
    });

    it('gives no bonus for a carol with soot licked in it', () => {
      const state = createState();
      lick(state, createSoot());
      state.note = firstCarol.notes.length - 1;
      lick(state, onTongue(state, 'big'));
      expect(state.score).toBe(10);
    });

    it('can earn the bonus again on the next carol', () => {
      const state = createState();
      lick(state, createSoot());
      state.note = firstCarol.notes.length - 1;
      lick(state, onTongue(state, 'big'));
      state.note = carols[state.carol].notes.length - 1;
      state.streak = 0;
      lick(state, onTongue(state, 'big'));
      expect(state.score).toBe(10 + 10 + CAROL_BONUS);
    });
  });

  describe('soot', () => {
    it('plays a sour note, costs a mitten and breaks the streak', () => {
      const state = createState();
      state.streak = 12;
      lick(state, createSoot());
      expect(state.notesToPlay).toEqual([{ note: SOUR_NOTE, beats: 1, voice: 'sour' }]);
      expect(state.mittens).toBe(MITTENS - 1);
      expect(state.streak).toBe(0);
      expect(state.score).toBe(0);
    });

    it('does not move the carol on', () => {
      const state = createState();
      lick(state, createSoot());
      expect(state.note).toBe(0);
    });
  });

  describe('the end of a round', () => {
    it('ends after 60 seconds', () => {
      const state = createState();
      state.kid.x = WIDTH - KID_HALF_WIDTH;
      for (let i = 0; i < (ROUND_TIME / 0.05) * 1.1 && state.phase === 'playing'; i++) {
        step(state, 0.05, fixed);
        state.mittens = MITTENS;
      }
      expect(state.phase).toBe('over');
      expect(state.endReason).toBe('time');
      expect(state.timeLeft).toBe(0);
    });

    it('ends when the last mitten is gone', () => {
      const state = createState();
      lick(state, createSoot());
      lick(state, createSoot());
      expect(state.phase).toBe('playing');
      lick(state, createSoot());
      expect(state.mittens).toBe(0);
      expect(state.phase).toBe('over');
      expect(state.endReason).toBe('mittens');
    });

    it('stops everything once the round is over', () => {
      const state = createState();
      state.timeLeft = 0.01;
      step(state, 0.05, fixed);
      const snapshot = JSON.stringify(state);
      walk(state, 1);
      step(state, 1, fixed);
      moveKidTo(state, 10);
      expect(state.kid.x).toBe(JSON.parse(snapshot).kid.x);
      expect(state.timeLeft).toBe(0);
    });
  });
});
