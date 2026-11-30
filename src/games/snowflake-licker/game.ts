import {
  canvasFont,
  carols,
  playNote,
  recordScore,
  theme,
  type CarnivalGame,
  type Voice,
} from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const ROUND_TIME = 60;
export const MITTENS = 3;
export const CAROL_BONUS = 100;
export const MAX_MULTIPLIER = 5;
/** Where the falling snow lands. */
export const GROUND_Y = HEIGHT - 50;
/** Pixels per second the kid walks while an arrow key is held. */
export const KID_SPEED = 360;
/** Half the kid's width: the kid never walks further off the edge than this. */
export const KID_HALF_WIDTH = 30;
/** How high the tip of the tongue is, and how far round it a flake still counts as licked. */
export const TONGUE_Y = GROUND_Y - 78;
export const TONGUE_RADIUS = 8;
/** Snow falls this much faster at the end of the round than at the start. */
export const SPEED_UP = 0.5;
export const SNOW_EVERY = 0.55;
export const SOOT_EVERY = 2.4;
/** The note soot plays, in the sour voice. */
export const SOUR_NOTE = 'C4';
export const COTTAGE = { x: 20, width: 130, height: 90 } as const;
export const CHIMNEY = { x: 112, y: GROUND_Y - COTTAGE.height - 70 } as const;

export type SnowSize = 'big' | 'medium' | 'small';
export type FlakeKind = SnowSize | 'soot';

/** Big flakes fall slowly, small ones fast. */
export const SNOWFLAKES: Record<SnowSize, { radius: number; speed: number; points: number }> = {
  big: { radius: 13, speed: 55, points: 10 },
  medium: { radius: 10, speed: 85, points: 20 },
  small: { radius: 7, speed: 125, points: 30 },
};
/** Soot is a bit bigger than the biggest snowflake. */
export const SOOT = { radius: 16, speed: 60 } as const;
const SWAY = { amount: 18, rate: 2.2 } as const;

export interface Flake {
  kind: FlakeKind;
  /** The middle of its sway. */
  x: number;
  y: number;
  radius: number;
  /** Pixels per second down, before the round speeds up. */
  speed: number;
  /** Pixels per second sideways: soot drifts away from the chimney. */
  drift: number;
  /** Radians, so flakes don't all sway together. */
  swayPhase: number;
  /** Seconds since it appeared. */
  age: number;
}

export interface NoteToPlay {
  note: string;
  beats: number;
  voice: Voice;
}

export interface SnowflakeLickerState {
  kid: {
    x: number;
    /** -1 walking left, 1 walking right, 0 standing. */
    direction: -1 | 0 | 1;
  };
  flakes: Flake[];
  score: number;
  streak: number;
  mittens: number;
  timeLeft: number;
  /** Index into `carols` of the carol being played. */
  carol: number;
  /** Index of the next note of that carol. */
  note: number;
  /** True once soot is licked during the current carol: no bonus for it. */
  sootThisCarol: boolean;
  snowTimer: number;
  sootTimer: number;
  notesToPlay: NoteToPlay[];
  phase: 'playing' | 'over';
  endReason: 'time' | 'mittens' | null;
}

export function createState(): SnowflakeLickerState {
  return {
    kid: { x: WIDTH / 2, direction: 0 },
    flakes: [],
    score: 0,
    streak: 0,
    mittens: MITTENS,
    timeLeft: ROUND_TIME,
    carol: 0,
    note: 0,
    sootThisCarol: false,
    snowTimer: 0,
    sootTimer: SOOT_EVERY,
    notesToPlay: [],
    phase: 'playing',
    endReason: null,
  };
}

function clampKid(x: number): number {
  return Math.min(WIDTH - KID_HALF_WIDTH, Math.max(KID_HALF_WIDTH, x));
}

/** Moves the kid under a point, as the mouse or a finger does. */
export function moveKidTo(state: SnowflakeLickerState, x: number): void {
  if (state.phase !== 'playing') return;
  state.kid.x = clampKid(x);
}

/** Sets which way the arrow keys walk the kid. */
export function walk(state: SnowflakeLickerState, direction: -1 | 0 | 1): void {
  state.kid.direction = direction;
}

export function tongueTip(state: SnowflakeLickerState): { x: number; y: number } {
  return { x: state.kid.x, y: TONGUE_Y };
}

/** Where the flake is now, swaying either side of its line. */
export function flakeX(flake: Flake): number {
  if (flake.kind === 'soot') return flake.x;
  return flake.x + Math.sin(flake.age * SWAY.rate + flake.swayPhase) * SWAY.amount;
}

/** True when the flake touches the tip of the tongue. */
export function isLick(state: SnowflakeLickerState, flake: Flake): boolean {
  const tip = tongueTip(state);
  return Math.hypot(flakeX(flake) - tip.x, flake.y - tip.y) <= flake.radius + TONGUE_RADIUS;
}

/** 1× for the first four licks in a row, 2× from the fifth, up to 5×. */
export function multiplier(streak: number): number {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(streak / 5));
}

/** How much faster snow falls this far into the round. */
export function fallSpeedFactor(state: SnowflakeLickerState): number {
  return 1 + SPEED_UP * (1 - state.timeLeft / ROUND_TIME);
}

export function createSnowflake(size: SnowSize, x: number, swayPhase = 0): Flake {
  const { radius, speed } = SNOWFLAKES[size];
  return { kind: size, x, y: -radius, radius, speed, drift: 0, swayPhase, age: 0 };
}

export function createSoot(drift = 40): Flake {
  return {
    kind: 'soot',
    x: CHIMNEY.x,
    y: CHIMNEY.y,
    radius: SOOT.radius,
    speed: SOOT.speed,
    drift,
    swayPhase: 0,
    age: 0,
  };
}

function nextCarolNote(state: SnowflakeLickerState): void {
  const carol = carols[state.carol];
  const { note, beats } = carol.notes[state.note];
  state.notesToPlay.push({ note, beats, voice: 'bell' });
  state.note += 1;
  if (state.note === carol.notes.length) {
    if (!state.sootThisCarol) state.score += CAROL_BONUS;
    state.carol = (state.carol + 1) % carols.length;
    state.note = 0;
    state.sootThisCarol = false;
  }
}

/** What happens when a flake touches the tongue. */
export function lick(state: SnowflakeLickerState, flake: Flake): void {
  if (flake.kind === 'soot') {
    state.notesToPlay.push({ note: SOUR_NOTE, beats: 1, voice: 'sour' });
    state.streak = 0;
    state.sootThisCarol = true;
    state.mittens = Math.max(0, state.mittens - 1);
    if (state.mittens === 0) endRound(state, 'mittens');
    return;
  }
  state.streak += 1;
  state.score += SNOWFLAKES[flake.kind].points * multiplier(state.streak);
  nextCarolNote(state);
}

function endRound(state: SnowflakeLickerState, reason: 'time' | 'mittens'): void {
  state.phase = 'over';
  state.endReason = reason;
}

function spawn(state: SnowflakeLickerState, dt: number, random: () => number): void {
  const sizes: SnowSize[] = ['big', 'medium', 'small'];
  state.snowTimer -= dt;
  while (state.snowTimer <= 0) {
    const size = sizes[Math.floor(random() * sizes.length)];
    const x = KID_HALF_WIDTH + random() * (WIDTH - KID_HALF_WIDTH * 2);
    state.flakes.push(createSnowflake(size, x, random() * Math.PI * 2));
    state.snowTimer += SNOW_EVERY / fallSpeedFactor(state);
  }
  state.sootTimer -= dt;
  while (state.sootTimer <= 0) {
    state.flakes.push(createSoot(30 + random() * 120));
    state.sootTimer += SOOT_EVERY * (0.6 + random() * 0.8);
  }
}

/** Advances the game by `dt` seconds. `random` picks where new flakes appear. */
export function step(state: SnowflakeLickerState, dt: number, random = Math.random): void {
  if (state.phase !== 'playing') return;

  state.kid.x = clampKid(state.kid.x + state.kid.direction * KID_SPEED * dt);

  const factor = fallSpeedFactor(state);
  const remaining: Flake[] = [];
  for (const flake of state.flakes) {
    flake.age += dt;
    flake.y += flake.speed * factor * dt;
    flake.x += flake.drift * dt;
    if (isLick(state, flake)) {
      lick(state, flake);
      if (state.mittens === 0) return;
    } else if (flake.y >= GROUND_Y) {
      // Snow that lands unlicked ends the streak; soot just lands.
      if (flake.kind !== 'soot') state.streak = 0;
    } else {
      remaining.push(flake);
    }
  }
  state.flakes = remaining;

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft === 0) {
    endRound(state, 'time');
    return;
  }

  spawn(state, dt, random);
}

function drawPine(ctx: CanvasRenderingContext2D, x: number, height: number) {
  const { colors } = theme;
  ctx.fillStyle = colors.wood;
  ctx.fillRect(x - 5, GROUND_Y - 16, 10, 16);
  for (let tier = 0; tier < 3; tier++) {
    const base = GROUND_Y - 12 - tier * (height / 4);
    const half = 34 - tier * 9;
    ctx.fillStyle = colors.pine;
    ctx.beginPath();
    ctx.moveTo(x - half, base);
    ctx.lineTo(x + half, base);
    ctx.lineTo(x, base - height / 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.snow;
    ctx.beginPath();
    ctx.moveTo(x - half * 0.35, base - height / 3.1);
    ctx.lineTo(x + half * 0.35, base - height / 3.1);
    ctx.lineTo(x, base - height / 2.2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCottage(ctx: CanvasRenderingContext2D, time: number) {
  const { colors } = theme;
  const top = GROUND_Y - COTTAGE.height;

  // The chimney, behind the roof, with smoke curling up out of it.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(CHIMNEY.x - 12, CHIMNEY.y, 24, top - CHIMNEY.y);
  ctx.fillStyle = colors.muted;
  for (let i = 0; i < 4; i++) {
    const rise = (time * 18 + i * 22) % 88;
    ctx.globalAlpha = 0.35 * (1 - rise / 88);
    ctx.beginPath();
    ctx.arc(CHIMNEY.x + Math.sin(rise / 14) * 8, CHIMNEY.y - rise, 9 + rise / 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = colors.wood;
  ctx.fillRect(COTTAGE.x, top, COTTAGE.width, COTTAGE.height);
  // A warm lit window.
  ctx.fillStyle = colors.accent;
  ctx.fillRect(COTTAGE.x + 22, top + 26, 30, 26);
  ctx.fillStyle = colors.surface;
  ctx.fillRect(COTTAGE.x + 84, top + 34, 26, COTTAGE.height - 34);
  // The roof, with snow on it.
  ctx.fillStyle = colors.surface;
  ctx.beginPath();
  ctx.moveTo(COTTAGE.x - 14, top + 4);
  ctx.lineTo(COTTAGE.x + COTTAGE.width + 14, top + 4);
  ctx.lineTo(COTTAGE.x + COTTAGE.width / 2, top - 56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.snow;
  ctx.beginPath();
  ctx.moveTo(COTTAGE.x - 14, top + 4);
  ctx.lineTo(COTTAGE.x + COTTAGE.width / 2, top - 56);
  ctx.lineTo(COTTAGE.x + COTTAGE.width + 14, top + 4);
  ctx.lineTo(COTTAGE.x + COTTAGE.width + 14, top - 4);
  ctx.lineTo(COTTAGE.x + COTTAGE.width / 2, top - 64);
  ctx.lineTo(COTTAGE.x - 14, top - 4);
  ctx.closePath();
  ctx.fill();
}

function drawFlake(ctx: CanvasRenderingContext2D, flake: Flake) {
  const { colors } = theme;
  const x = flakeX(flake);
  if (flake.kind === 'soot') {
    ctx.fillStyle = colors.soot;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const angle = (Math.PI * 2 * i) / 7 + flake.age;
      const r = flake.radius * (i % 2 === 0 ? 1 : 0.75);
      ctx.lineTo(x + Math.cos(angle) * r, flake.y + Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
    return;
  }
  // Six arms, turning slowly as it falls.
  ctx.strokeStyle = colors.snow;
  ctx.lineWidth = flake.radius > 10 ? 2.5 : 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * i) / 3 + flake.age * 0.8;
    ctx.moveTo(x, flake.y);
    ctx.lineTo(x + Math.cos(angle) * flake.radius, flake.y + Math.sin(angle) * flake.radius);
  }
  ctx.stroke();
}

function drawKid(ctx: CanvasRenderingContext2D, state: SnowflakeLickerState) {
  const { colors } = theme;
  const x = state.kid.x;
  const headY = TONGUE_Y - 18;

  // Coat and legs.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(x - 22, headY + 26, 44, GROUND_Y - headY - 40);
  ctx.fillStyle = colors.background;
  ctx.fillRect(x - 16, GROUND_Y - 14, 12, 14);
  ctx.fillRect(x + 4, GROUND_Y - 14, 12, 14);

  // The scarf: embroidery red with wool white stripes.
  ctx.fillStyle = colors.stripeA;
  ctx.fillRect(x - 24, headY + 20, 48, 12);
  ctx.fillRect(x + 8, headY + 26, 12, 30);
  ctx.fillStyle = colors.stripeB;
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 20 + i * 12, headY + 20, 4, 12);
  ctx.fillRect(x + 8, headY + 44, 12, 4);

  // Face, tipped back to catch the snow. The theme has no skin tone; ice is the
  // closest pale colour.
  ctx.fillStyle = colors.ice;
  ctx.beginPath();
  ctx.arc(x, headY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.background;
  ctx.beginPath();
  ctx.arc(x - 8, headY - 6, 2.5, 0, Math.PI * 2);
  ctx.arc(x + 8, headY - 6, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // The tongue, out and up.
  ctx.fillStyle = colors.danger;
  ctx.beginPath();
  ctx.ellipse(x, TONGUE_Y - 1, 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // The căciulă: red, a white band, and a white bobble.
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  ctx.arc(x, headY - 8, 22, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = colors.stripeB;
  ctx.fillRect(x - 23, headY - 12, 46, 7);
  ctx.beginPath();
  ctx.arc(x, headY - 32, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawMitten(ctx: CanvasRenderingContext2D, x: number, y: number, kept: boolean) {
  const { colors } = theme;
  ctx.globalAlpha = kept ? 1 : 0.3;
  ctx.fillStyle = kept ? colors.stripeA : colors.muted;
  ctx.beginPath();
  ctx.ellipse(x, y, 9, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 9, y + 1, 4, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kept ? colors.stripeB : colors.muted;
  ctx.fillRect(x - 9, y + 9, 18, 5);
  ctx.globalAlpha = 1;
}

function draw(ctx: CanvasRenderingContext2D, state: SnowflakeLickerState, time: number) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  drawCottage(ctx, time);
  drawPine(ctx, WIDTH - 70, 150);
  drawPine(ctx, WIDTH - 150, 110);

  ctx.fillStyle = colors.snow;
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);

  drawKid(ctx, state);
  for (const flake of state.flakes) drawFlake(ctx, flake);

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, 30);
  ctx.fillText(`Streak ${state.streak} (×${multiplier(state.streak)})`, 180, 30);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(state.timeLeft)}s`, WIDTH - 130, 30);
  for (let i = 0; i < MITTENS; i++) drawMitten(ctx, WIDTH - 90 + i * 30, 24, i < state.mittens);

  ctx.fillStyle = colors.background;
  ctx.font = canvasFont('small');
  ctx.textAlign = 'left';
  const carol = carols[state.carol];
  ctx.fillText(`♪ ${carol.name}: note ${state.note + 1} of ${carol.notes.length}`, 16, HEIGHT - 18);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const why = state.endReason === 'mittens' ? 'Out of mittens!' : "Time's up!";
    ctx.fillText(`${why} You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

const LEFT_KEYS = ['ArrowLeft', 'a', 'A'];
const RIGHT_KEYS = ['ArrowRight', 'd', 'D'];

export const snowflakeLicker: CarnivalGame = {
  id: 'snowflake-licker',
  name: 'Fulgi pe limbă',
  description:
    'Catch falling snowflakes on your tongue to play a carol, and dodge the chimney soot.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    // Let a finger drag across the canvas without scrolling the page.
    const touchAction = canvas.style.touchAction;
    canvas.style.touchAction = 'none';

    let state = createState();
    let scoreRecorded = false;
    const held = new Set<string>();

    const updateWalk = () => {
      const left = LEFT_KEYS.some((key) => held.has(key));
      const right = RIGHT_KEYS.some((key) => held.has(key));
      walk(state, left === right ? 0 : left ? -1 : 1);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (![...LEFT_KEYS, ...RIGHT_KEYS].includes(event.key)) return;
      event.preventDefault();
      held.add(event.key);
      updateWalk();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      held.delete(event.key);
      updateWalk();
    };
    const toCanvasX = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return ((event.clientX - rect.left) / rect.width) * WIDTH;
    };
    const onMove = (event: PointerEvent) => moveKidTo(state, toCanvasX(event));
    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
        updateWalk();
      } else {
        moveKidTo(state, toCanvasX(event));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      for (const { note, beats, voice } of state.notesToPlay) playNote(note, { beats, voice });
      state.notesToPlay = [];
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(snowflakeLicker.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, time / 1000);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.style.touchAction = touchAction;
    };
  },
};

export default snowflakeLicker;
