import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const CASTS = 10;
export const HOLE = { x: WIDTH / 2, y: HEIGHT / 2, radius: 150 } as const;
/** How close to a fish's middle the hook has to land to catch it. */
export const CATCH_RADIUS = 24;
/** Seconds the hook takes to go down through the hole, and the same to come back up. */
export const DROP_TIME = 0.4;
const POND_RADIUS = 230;
const LOOPS = [
  { radius: 110, speed: 0.7, values: [10, 20, 10, 30, 10, 20] },
  { radius: 55, speed: -1.3, values: [50, 30, 50] },
];

export interface Fish {
  /** Radians round the hole's middle. */
  angle: number;
  /** Distance from the hole's middle. */
  radius: number;
  /** Radians per second; negative swims the other way round. */
  speed: number;
  /** Points for catching it, painted on its side. */
  value: number;
  /** True while it hangs on the hook on the way up. */
  hooked: boolean;
}

export interface Hook {
  x: number;
  y: number;
  /** 0 at the surface, 1 at the bottom of the drop. */
  depth: number;
  phase: 'ready' | 'lowering' | 'raising';
  /** The fish on the hook, if any. */
  fish: Fish | null;
}

export interface IceFishingState {
  fish: Fish[];
  hook: Hook;
  casts: number;
  score: number;
  phase: 'playing' | 'over';
}

export function createState(): IceFishingState {
  const fish = LOOPS.flatMap((loop) =>
    loop.values.map((value, i) => ({
      angle: (Math.PI * 2 * i) / loop.values.length,
      radius: loop.radius,
      speed: loop.speed,
      value,
      hooked: false,
    })),
  );
  return {
    fish,
    hook: { x: HOLE.x, y: HOLE.y, depth: 0, phase: 'ready', fish: null },
    casts: CASTS,
    score: 0,
    phase: 'playing',
  };
}

export function fishPosition(fish: Fish): { x: number; y: number } {
  return {
    x: HOLE.x + Math.cos(fish.angle) * fish.radius,
    y: HOLE.y + Math.sin(fish.angle) * fish.radius,
  };
}

/** Keeps a point inside the hole, so the hook always goes through it. */
export function clampToHole(x: number, y: number): { x: number; y: number } {
  const dx = x - HOLE.x;
  const dy = y - HOLE.y;
  const distance = Math.hypot(dx, dy);
  const limit = HOLE.radius - 10;
  if (distance <= limit) return { x, y };
  return { x: HOLE.x + (dx / distance) * limit, y: HOLE.y + (dy / distance) * limit };
}

/** The free fish nearest the point, if one is within reach of the hook. */
export function fishAt(state: IceFishingState, x: number, y: number): Fish | undefined {
  let nearest: Fish | undefined;
  let best = CATCH_RADIUS;
  for (const fish of state.fish) {
    if (fish.hooked) continue;
    const at = fishPosition(fish);
    const distance = Math.hypot(at.x - x, at.y - y);
    if (distance <= best) {
      nearest = fish;
      best = distance;
    }
  }
  return nearest;
}

/** Moves the hook over the water while it is out of the hole. */
export function aim(state: IceFishingState, x: number, y: number): void {
  if (state.hook.phase !== 'ready') return;
  Object.assign(state.hook, clampToHole(x, y));
}

/** Lowers the hook through the hole at the aim point. Returns false if nothing was cast. */
export function cast(state: IceFishingState, x: number, y: number): boolean {
  if (state.phase !== 'playing' || state.casts === 0 || state.hook.phase !== 'ready') return false;
  aim(state, x, y);
  state.hook.phase = 'lowering';
  state.casts -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: IceFishingState, dt: number): void {
  for (const fish of state.fish) fish.angle += fish.speed * dt;

  const hook = state.hook;
  if (hook.phase === 'lowering') {
    hook.depth = Math.min(1, hook.depth + dt / DROP_TIME);
    if (hook.depth === 1) {
      const fish = fishAt(state, hook.x, hook.y);
      if (fish) {
        fish.hooked = true;
        hook.fish = fish;
      }
      hook.phase = 'raising';
    }
  } else if (hook.phase === 'raising') {
    hook.depth = Math.max(0, hook.depth - dt / DROP_TIME);
    if (hook.depth === 0) {
      if (hook.fish) {
        state.score += hook.fish.value;
        // Let it go: it slips back into its place in the loop.
        hook.fish.hooked = false;
        hook.fish = null;
      }
      hook.phase = 'ready';
    }
  }

  if (state.casts === 0 && hook.phase === 'ready') state.phase = 'over';
}

function drawFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  value: number,
) {
  const { colors } = theme;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(-34, -11);
  ctx.lineTo(-34, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = colors.background;
  ctx.font = canvasFont('small', 'bold');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(value), x, y);
  ctx.textBaseline = 'alphabetic';
}

function draw(ctx: CanvasRenderingContext2D, state: IceFishingState) {
  const { colors } = theme;
  const hook = state.hook;

  // Snow all round the pond.
  ctx.fillStyle = colors.text;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // The frozen pond: water seen through the ice.
  ctx.fillStyle = colors.muted;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.arc(HOLE.x + 8, HOLE.y + 10, POND_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.water;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(HOLE.x, HOLE.y, POND_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // The hole, with a ring of snow shovelled round it.
  ctx.fillStyle = colors.text;
  ctx.beginPath();
  ctx.arc(HOLE.x, HOLE.y, HOLE.radius + 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.muted;
  ctx.beginPath();
  ctx.arc(HOLE.x + 4, HOLE.y + 6, HOLE.radius + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.water;
  ctx.beginPath();
  ctx.arc(HOLE.x, HOLE.y, HOLE.radius, 0, Math.PI * 2);
  ctx.fill();

  // Fish under the water, only seen through the hole.
  ctx.save();
  ctx.beginPath();
  ctx.arc(HOLE.x, HOLE.y, HOLE.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.85;
  for (const fish of state.fish) {
    if (fish.hooked) continue;
    const at = fishPosition(fish);
    drawFish(
      ctx,
      at.x,
      at.y,
      fish.angle + (fish.speed > 0 ? Math.PI / 2 : -Math.PI / 2),
      fish.value,
    );
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // The rod reaches in from the bank, and the line drops from its tip.
  const tip = { x: HOLE.x + 120, y: HOLE.y + 190 };
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(WIDTH - 30 + 6, HEIGHT + 20 + 6);
  ctx.lineTo(tip.x + 6, tip.y + 6);
  ctx.stroke();
  ctx.strokeStyle = colors.wood;
  ctx.beginPath();
  ctx.moveTo(WIDTH - 30, HEIGHT + 20);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();

  ctx.strokeStyle = colors.background;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(hook.x, hook.y);
  ctx.stroke();

  // The hook looks smaller the deeper it goes.
  if (hook.fish) {
    ctx.globalAlpha = 1 - hook.depth * 0.5;
    drawFish(ctx, hook.x, hook.y + 14, Math.PI / 2, hook.fish.value);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = colors.background;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 1 - hook.depth * 0.6;
  ctx.beginPath();
  ctx.arc(hook.x, hook.y + 4, 8 - hook.depth * 4, 0, Math.PI);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = colors.background;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Casts ${state.casts}/${CASTS}`, WIDTH - 16, 32);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of casts! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const iceFishing: CarnivalGame = {
  id: 'ice-fishing',
  name: 'Ice Fishing',
  description: 'Drop your hook through the ice as the fish swim by. Each fish scores its number.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => {
      const at = toCanvas(event);
      aim(state, at.x, at.y);
    };
    const onDown = (event: PointerEvent) => {
      const at = toCanvas(event);
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        cast(state, at.x, at.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(iceFishing.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default iceFishing;
