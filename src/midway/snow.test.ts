import { describe, expect, it } from 'vitest';
import { seededRandom } from './world';
import { CALM_SNOW_FLAKES, createSnow, flakeCount, flakeX, SNOW_FLAKES, updateSnow } from './snow';

const view = { w: 400, h: 300 };

describe('createSnow', () => {
  it('scatters a fixed number of flakes over the view', () => {
    const flakes = createSnow(view, false, seededRandom(1));
    expect(flakes).toHaveLength(SNOW_FLAKES);
    for (const f of flakes) {
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x).toBeLessThan(view.w);
      expect(f.y).toBeGreaterThanOrEqual(0);
      expect(f.y).toBeLessThan(view.h);
    }
  });

  it('mixes a few sizes, and bigger flakes fall faster', () => {
    const flakes = createSnow(view, false, seededRandom(2));
    const sizes = [...new Set(flakes.map((f) => f.size))].sort((a, b) => a - b);
    expect(sizes.length).toBeGreaterThanOrEqual(3);
    const average = (size: number) => {
      const some = flakes.filter((f) => f.size === size);
      return some.reduce((sum, f) => sum + f.speed, 0) / some.length;
    };
    expect(average(sizes[0])).toBeLessThan(average(sizes.at(-1)!));
  });

  it('makes far fewer, slower flakes when the browser asks for reduced motion', () => {
    const calm = createSnow(view, true, seededRandom(3));
    const busy = createSnow(view, false, seededRandom(3));
    expect(calm).toHaveLength(CALM_SNOW_FLAKES);
    expect(flakeCount(true)).toBeLessThan(flakeCount(false) / 4);
    const top = (flakes: typeof calm) => Math.max(...flakes.map((f) => f.speed));
    expect(top(calm)).toBeLessThan(top(busy) / 2);
  });
});

describe('updateSnow', () => {
  it('drifts flakes down and along their sway', () => {
    const flakes = createSnow(view, false, seededRandom(4));
    const before = flakes.map((f) => ({ y: f.y, phase: f.phase }));
    updateSnow(flakes, { w: view.w, h: 10_000 }, 0.5, seededRandom(5));
    flakes.forEach((f, i) => {
      expect(f.y).toBeCloseTo(before[i].y + f.speed * 0.5);
      expect(f.phase).toBeGreaterThan(before[i].phase);
    });
  });

  it('reuses a flake that leaves the bottom of the view at the top', () => {
    const flakes = createSnow(view, false, seededRandom(6));
    const first = flakes[0];
    first.y = view.h + 50;
    updateSnow(flakes, view, 0.01, seededRandom(7));
    expect(flakes).toHaveLength(SNOW_FLAKES);
    expect(flakes[0]).toBe(first);
    expect(first.y).toBeLessThan(0);
    expect(first.x).toBeGreaterThanOrEqual(0);
    expect(first.x).toBeLessThan(view.w);
  });

  it('keeps every flake in play over a long snowfall', () => {
    const flakes = createSnow(view, false, seededRandom(8));
    const random = seededRandom(9);
    for (let i = 0; i < 2000; i++) updateSnow(flakes, view, 0.05, random);
    expect(flakes).toHaveLength(SNOW_FLAKES);
    for (const f of flakes) {
      expect(f.y).toBeGreaterThanOrEqual(-f.size);
      expect(f.y).toBeLessThanOrEqual(view.h + f.size);
    }
  });
});

describe('flakeX', () => {
  it('sways a flake either side of where it falls', () => {
    const flake = { x: 100, y: 0, size: 1, speed: 10, sway: 4, phase: Math.PI / 2 };
    expect(flakeX(flake, view)).toBeCloseTo(104);
    flake.phase = -Math.PI / 2;
    expect(flakeX(flake, view)).toBeCloseTo(96);
  });

  it('wraps a flake that sways past the edge back onto the view', () => {
    const flake = { x: 1, y: 0, size: 1, speed: 10, sway: 4, phase: -Math.PI / 2 };
    expect(flakeX(flake, view)).toBeCloseTo(397);
  });
});
