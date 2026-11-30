import { describe, expect, it } from 'vitest';
import {
  CASTS,
  CATCH_RADIUS,
  DROP_TIME,
  HOLE,
  cast,
  clampToHole,
  createState,
  fishAt,
  fishPosition,
  step,
  type IceFishingState,
} from './game';

/** Runs a whole cast: down through the hole and back up. */
function finishCast(state: IceFishingState) {
  for (let i = 0; i < 20 && state.hook.phase !== 'ready'; i++) step(state, DROP_TIME / 4);
}

/** A state with one still fish at a known spot. */
function oneFish(value = 30): IceFishingState {
  const state = createState();
  state.fish = [{ angle: 0, radius: 100, speed: 0, value, hooked: false }];
  return state;
}

describe('ice fishing', () => {
  it('starts with every cast left and no score', () => {
    const state = createState();
    expect(state.casts).toBe(CASTS);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.hook.phase).toBe('ready');
    expect(state.fish.length).toBeGreaterThan(0);
  });

  it('keeps every fish under the hole as it swims round', () => {
    const state = createState();
    for (let i = 0; i < 50; i++) {
      step(state, 0.1);
      for (const fish of state.fish) {
        const at = fishPosition(fish);
        expect(Math.hypot(at.x - HOLE.x, at.y - HOLE.y)).toBeLessThan(HOLE.radius);
      }
    }
  });

  it('uses one cast each time the hook goes down', () => {
    const state = createState();
    expect(cast(state, HOLE.x, HOLE.y)).toBe(true);
    expect(state.casts).toBe(CASTS - 1);
    expect(state.hook.phase).toBe('lowering');
  });

  it('cannot cast again while the hook is still in the water', () => {
    const state = createState();
    cast(state, HOLE.x, HOLE.y);
    expect(cast(state, HOLE.x, HOLE.y)).toBe(false);
    expect(state.casts).toBe(CASTS - 1);
  });

  it('scores the number on the fish it catches once the hook is back up', () => {
    const state = oneFish(30);
    const at = fishPosition(state.fish[0]);
    cast(state, at.x, at.y);
    step(state, DROP_TIME);
    expect(state.hook.fish).toBe(state.fish[0]);
    expect(state.score).toBe(0);
    finishCast(state);
    expect(state.score).toBe(30);
    expect(state.fish[0].hooked).toBe(false);
  });

  it('scores nothing when the hook misses', () => {
    const state = oneFish();
    const at = fishPosition(state.fish[0]);
    cast(state, at.x, at.y + CATCH_RADIUS * 2);
    finishCast(state);
    expect(state.score).toBe(0);
    expect(state.casts).toBe(CASTS - 1);
  });

  it('catches a fish that swims under the hook while it goes down', () => {
    const state = oneFish();
    state.fish[0].speed = 1;
    cast(state, HOLE.x + 100 * Math.cos(DROP_TIME), HOLE.y + 100 * Math.sin(DROP_TIME));
    step(state, DROP_TIME);
    expect(state.hook.fish).toBe(state.fish[0]);
  });

  it('only finds fish within reach of the hook', () => {
    const state = oneFish();
    const at = fishPosition(state.fish[0]);
    expect(fishAt(state, at.x + CATCH_RADIUS - 1, at.y)).toBe(state.fish[0]);
    expect(fishAt(state, at.x + CATCH_RADIUS + 1, at.y)).toBeUndefined();
  });

  it('keeps the hook inside the hole', () => {
    const inside = clampToHole(HOLE.x + 20, HOLE.y);
    expect(inside).toEqual({ x: HOLE.x + 20, y: HOLE.y });
    const outside = clampToHole(HOLE.x + 1000, HOLE.y);
    expect(outside.x).toBeLessThan(HOLE.x + HOLE.radius);
    expect(outside.y).toBe(HOLE.y);
  });

  it('ends the round once the last cast is back up', () => {
    const state = createState();
    state.casts = 1;
    cast(state, HOLE.x, HOLE.y);
    step(state, DROP_TIME / 2);
    expect(state.phase).toBe('playing');
    finishCast(state);
    expect(state.phase).toBe('over');
    expect(cast(state, HOLE.x, HOLE.y)).toBe(false);
  });
});
