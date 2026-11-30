/**
 * Falling snow over the midway, as plain functions so it can be tested
 * without a browser. Flakes live in view coordinates (world pixels from the
 * top left of the screen), so the snow stays over the view as you walk.
 */

export interface Flake {
  /** Where the flake sways around, across the view. */
  x: number;
  y: number;
  /** Width in world pixels. Bigger flakes are nearer, so they fall faster. */
  size: number;
  /** World pixels per second, downwards. */
  speed: number;
  /** How far either side of `x` the flake sways. */
  sway: number;
  /** Where the flake is in its sway, in radians. */
  phase: number;
}

export interface SnowView {
  w: number;
  h: number;
}

export const SNOW_FLAKES = 150;
/** With reduced motion: far fewer flakes, falling slowly. */
export const CALM_SNOW_FLAKES = 25;
const CALM_SLOWDOWN = 0.35;

/** A few layers, far to near, so the snow looks deep. */
const LAYERS = [
  { size: 0.8, speed: 9, sway: 2 },
  { size: 1.3, speed: 16, sway: 3.5 },
  { size: 2, speed: 26, sway: 5 },
] as const;

/** The number of flakes to draw, given whether the browser asks for reduced motion. */
export function flakeCount(calm: boolean): number {
  return calm ? CALM_SNOW_FLAKES : SNOW_FLAKES;
}

/** Makes one flake somewhere across the view at height `y`. */
function makeFlake(view: SnowView, y: number, calm: boolean, random: () => number): Flake {
  const layer = LAYERS[Math.floor(random() * LAYERS.length) % LAYERS.length];
  return {
    x: random() * view.w,
    y,
    size: layer.size,
    speed: layer.speed * (0.8 + random() * 0.4) * (calm ? CALM_SLOWDOWN : 1),
    sway: layer.sway,
    phase: random() * Math.PI * 2,
  };
}

/** Scatters a fixed set of flakes over the whole view. */
export function createSnow(view: SnowView, calm: boolean, random: () => number): Flake[] {
  return Array.from({ length: flakeCount(calm) }, () =>
    makeFlake(view, random() * view.h, calm, random),
  );
}

/**
 * Moves every flake down and along its sway. A flake that falls out of the
 * bottom of the view goes back to the top, so no flake is ever made or thrown
 * away once the snow starts.
 */
export function updateSnow(flakes: Flake[], view: SnowView, dt: number, random: () => number) {
  for (const flake of flakes) {
    flake.y += flake.speed * dt;
    flake.phase += dt * (0.6 + flake.size * 0.3);
    if (flake.y - flake.size > view.h) {
      flake.y = -flake.size;
      flake.x = random() * view.w;
    }
  }
}

/** Where to draw a flake across the view, swayed and wrapped to stay on screen. */
export function flakeX(flake: Flake, view: SnowView): number {
  const x = flake.x + Math.sin(flake.phase) * flake.sway;
  return view.w > 0 ? ((x % view.w) + view.w) % view.w : x;
}
