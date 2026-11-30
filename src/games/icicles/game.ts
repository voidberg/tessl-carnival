import {
  canvasFont,
  playNote,
  recordScore,
  theme,
  type CarnivalGame,
  type Voice,
} from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** One note per icicle, from the longest (lowest) to the shortest (highest). */
export const NOTES = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'] as const;
export const FIRST_TUNE_LENGTH = 3;
export const SPARES = 3;
export const POINTS_PER_NOTE = 10;
/** Seconds from one note of the roof's tune to the next. */
export const NOTE_SECONDS = 0.65;
/** Seconds an icicle glows for each note. */
export const GLOW_SECONDS = 0.45;
/** Seconds of quiet before the roof starts its tune. */
export const PAUSE_SECONDS = 0.9;

const EAVES_Y = 190;
const ICICLE_SPACING = 90;
const ICICLE_WIDTH = 34;
const FIRST_ICICLE_X = WIDTH / 2 - (ICICLE_SPACING * (NOTES.length - 1)) / 2;
const GROUND_Y = HEIGHT - 60;
const GUTTER = { x: 640, y: EAVES_Y + 20, width: 120 } as const;
const FALL_SECONDS = 0.6;

export interface Icicle {
  x: number;
  length: number;
}

/** Where each icicle hangs. Longer icicles play lower notes. */
export const ICICLES: readonly Icicle[] = NOTES.map((_, i) => ({
  x: FIRST_ICICLE_X + i * ICICLE_SPACING - 90,
  length: 190 - i * 24,
}));

export interface QueuedNote {
  note: string;
  voice: Voice;
}

export interface IciclesState {
  /** The tune, as icicle indexes. Each round adds one note to the end. */
  tune: number[];
  /** 'listening' while the roof plays, 'answering' while the player plays it back. */
  phase: 'listening' | 'answering' | 'over';
  /** Seconds into the roof's tune, counted from the end of the pause. */
  clock: number;
  /** How many notes of the tune the roof has played so far. */
  played: number;
  /** How many notes of the tune the player has played back right so far. */
  answered: number;
  spares: number;
  score: number;
  /** The longest tune the player has played back in full. */
  longest: number;
  /** The icicle that glows, and for how many more seconds. */
  glow: { icicle: number; time: number } | null;
  /** Spare icicles falling into the snow, by spare slot, and how long they've fallen. */
  falling: { slot: number; age: number }[];
  notesToPlay: QueuedNote[];
  random: () => number;
}

function randomIcicle(random: () => number): number {
  return Math.min(NOTES.length - 1, Math.floor(random() * NOTES.length));
}

function listen(state: IciclesState): void {
  state.phase = 'listening';
  state.clock = -PAUSE_SECONDS;
  state.played = 0;
  state.answered = 0;
}

export function createState(random: () => number = Math.random): IciclesState {
  const state: IciclesState = {
    tune: Array.from({ length: FIRST_TUNE_LENGTH }, () => randomIcicle(random)),
    phase: 'listening',
    clock: 0,
    played: 0,
    answered: 0,
    spares: SPARES,
    score: 0,
    longest: 0,
    glow: null,
    falling: [],
    notesToPlay: [],
    random,
  };
  listen(state);
  return state;
}

/** Adds one note to the end of the tune. */
export function growTune(state: IciclesState): void {
  state.tune.push(randomIcicle(state.random));
}

/**
 * The player plays an icicle. Ignored unless it's the player's turn.
 * Returns whether it was the right note.
 */
export function playIcicle(state: IciclesState, icicle: number): boolean {
  if (state.phase !== 'answering' || icicle < 0 || icicle >= NOTES.length) return false;
  state.glow = { icicle, time: GLOW_SECONDS };

  if (state.tune[state.answered] !== icicle) {
    state.notesToPlay.push({ note: NOTES[icicle], voice: 'sour' });
    state.spares -= 1;
    state.falling.push({ slot: state.spares, age: 0 });
    if (state.spares === 0) state.phase = 'over';
    else listen(state);
    return false;
  }

  state.notesToPlay.push({ note: NOTES[icicle], voice: 'bell' });
  state.score += POINTS_PER_NOTE;
  state.answered += 1;
  if (state.answered === state.tune.length) {
    state.score += POINTS_PER_NOTE * state.tune.length;
    state.longest = state.tune.length;
    growTune(state);
    listen(state);
  }
  return true;
}

/** Advances the game by `dt` seconds: plays the roof's tune and fades the glow. */
export function step(state: IciclesState, dt: number): void {
  if (state.glow) {
    state.glow.time -= dt;
    if (state.glow.time <= 0) state.glow = null;
  }
  for (const spare of state.falling) spare.age += dt;
  state.falling = state.falling.filter((s) => s.age < FALL_SECONDS);

  if (state.phase !== 'listening') return;
  // Let the player's last note fade before the roof starts.
  if (state.clock < 0 && state.glow) return;
  state.clock += dt;
  while (state.played < state.tune.length && state.clock >= state.played * NOTE_SECONDS) {
    const icicle = state.tune[state.played];
    state.notesToPlay.push({ note: NOTES[icicle], voice: 'bell' });
    state.glow = { icicle, time: GLOW_SECONDS };
    state.played += 1;
  }
  if (state.played === state.tune.length && state.clock >= state.tune.length * NOTE_SECONDS) {
    state.phase = 'answering';
  }
}

/** The icicle at a point on the canvas, or -1 for none. */
export function icicleAt(x: number, y: number): number {
  return ICICLES.findIndex(
    (icicle) =>
      Math.abs(x - icicle.x) <= ICICLE_SPACING / 2 &&
      y >= EAVES_Y - 10 &&
      y <= EAVES_Y + icicle.length + 20,
  );
}

function drawIcicle(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  width: number,
  length: number,
) {
  ctx.beginPath();
  ctx.moveTo(x - width / 2, top);
  ctx.lineTo(x + width / 2, top);
  ctx.lineTo(x, top + length);
  ctx.closePath();
  ctx.fill();
}

function draw(ctx: CanvasRenderingContext2D, state: IciclesState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Snow on the ground.
  ctx.fillStyle = colors.snow;
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);

  // The cottage wall, with a lit window, under the roof.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(40, EAVES_Y, WIDTH - 80, GROUND_Y - EAVES_Y);
  ctx.fillStyle = colors.accent;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(WIDTH / 2 - 40, GROUND_Y - 120, 80, 70);
  ctx.globalAlpha = 1;

  // The roof, heavy with snow.
  ctx.fillStyle = colors.soot;
  ctx.beginPath();
  ctx.moveTo(0, EAVES_Y);
  ctx.lineTo(WIDTH / 2, 40);
  ctx.lineTo(WIDTH, EAVES_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.snow;
  ctx.beginPath();
  ctx.moveTo(-10, EAVES_Y - 4);
  ctx.lineTo(WIDTH / 2, 30);
  ctx.lineTo(WIDTH + 10, EAVES_Y - 4);
  ctx.lineTo(WIDTH + 10, EAVES_Y + 8);
  ctx.quadraticCurveTo(WIDTH / 2, EAVES_Y - 20, -10, EAVES_Y + 8);
  ctx.closePath();
  ctx.fill();

  // The icicles, and the one playing glows lantern gold.
  ICICLES.forEach((icicle, i) => {
    const glowing = state.glow?.icicle === i;
    ctx.fillStyle = glowing ? colors.accent : colors.ice;
    drawIcicle(ctx, icicle.x, EAVES_Y, ICICLE_WIDTH, icicle.length);
    ctx.fillStyle = glowing ? colors.accent : colors.muted;
    ctx.font = canvasFont('small', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), icicle.x, EAVES_Y + icicle.length + 22);
  });

  // The gutter, with a small spare icicle for each mistake left.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(GUTTER.x, GUTTER.y, GUTTER.width, 10);
  ctx.fillStyle = colors.ice;
  const spareSpacing = GUTTER.width / SPARES;
  for (let slot = 0; slot < state.spares; slot++) {
    drawIcicle(ctx, GUTTER.x + spareSpacing * (slot + 0.5), GUTTER.y + 10, 14, 40);
  }
  for (const spare of state.falling) {
    const progress = spare.age / FALL_SECONDS;
    const y = GUTTER.y + 10 + (GROUND_Y - GUTTER.y - 30) * progress * progress;
    ctx.globalAlpha = 1 - progress;
    drawIcicle(ctx, GUTTER.x + spareSpacing * (spare.slot + 0.5), y, 14, 40);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = colors.background;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'center';
  ctx.fillText(
    state.phase === 'listening' ? 'Listen…' : state.phase === 'answering' ? 'Your turn' : '',
    WIDTH / 2,
    HEIGHT - 20,
  );
  ctx.textAlign = 'right';
  ctx.fillText(`Tune ${state.tune.length} notes`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`You scored ${state.score}`, WIDTH / 2, HEIGHT / 2 - 20);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText(`Longest tune played back: ${state.longest} notes`, WIDTH / 2, HEIGHT / 2 + 20);
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 56);
  }
}

export const icicles: CarnivalGame = {
  id: 'icicles',
  name: 'Țurțurii',
  description: 'The icicles on the roof play a tune. Play it back, one note longer each round.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
      const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      playIcicle(state, icicleAt(x, y));
    };
    const onKey = (event: KeyboardEvent) => {
      const key = Number(event.key);
      if (Number.isInteger(key) && key >= 1 && key <= NOTES.length) playIcicle(state, key - 1);
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't rush through the tune.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      for (const { note, voice } of state.notesToPlay) playNote(note, { beats: 1.5, voice });
      state.notesToPlay = [];
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(icicles.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  },
};

export default icicles;
