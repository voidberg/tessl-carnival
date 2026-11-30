import {
  canvasFont,
  carols,
  playNote,
  recordScore,
  theme,
  type CarnivalGame,
  type Carol,
  type Voice,
} from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const HOUSES = 3;
/** How far from a note a press still counts, in seconds. */
export const PERFECT_WINDOW = 0.06;
export const GOOD_WINDOW = 0.15;
export const POINTS = { perfect: 3, good: 1, miss: 0 } as const;
/** Seconds per beat at the first house. */
export const BASE_SECONDS_PER_BEAT = 0.5;
/** Each house's carol is this much faster than the one before. */
export const SPEED_UP = 1.15;
/** Seconds before the first note reaches the bell. */
export const LEAD_IN = 2;
/** Seconds after the last note before the gazda comes to the door. */
const END_PAUSE = 1;
/** Seconds the gazda stands at the door. */
export const GAZDA_TIME = 3;

export type Judgement = 'perfect' | 'good' | 'miss';
export type Treat = 'nuci' | 'mere' | 'covrigi' | 'colaci';

export interface ChartNote {
  note: string;
  beats: number;
  /** When the note reaches the bell, in seconds on the house's clock. */
  time: number;
  result?: Judgement;
}

export interface NoteToPlay {
  note: string;
  beats: number;
  voice: Voice;
}

export interface CarolersState {
  house: number;
  carol: Carol;
  /** Seconds since this house's carol started. */
  clock: number;
  notes: ChartNote[];
  houseScore: number;
  /** The treats from each finished house, in order. */
  treats: Treat[];
  score: number;
  phase: 'playing' | 'gazda' | 'over';
  /** Seconds the gazda has been at the door. */
  gazdaClock: number;
  lastJudgement?: { result: Judgement; at: number };
  notesToPlay: NoteToPlay[];
}

/** Seconds per beat at a house: the first is house 0, and each is faster. */
export function secondsPerBeat(house: number): number {
  return BASE_SECONDS_PER_BEAT / SPEED_UP ** house;
}

export function carolForHouse(house: number): Carol {
  return carols[house % carols.length];
}

/** The carol's notes with the time each reaches the bell at this house's speed. */
export function chartFor(carol: Carol, house: number): ChartNote[] {
  const beat = secondsPerBeat(house);
  let time = LEAD_IN;
  return carol.notes.map(({ note, beats }) => {
    const chartNote = { note, beats, time };
    time += beats * beat;
    return chartNote;
  });
}

/** How a press `offset` seconds away from a note is scored. */
export function judge(offset: number): Judgement {
  const distance = Math.abs(offset);
  if (distance <= PERFECT_WINDOW) return 'perfect';
  if (distance <= GOOD_WINDOW) return 'good';
  return 'miss';
}

/** The gazda's treat for a carol that scored `points` out of `maxPoints`. */
export function treatFor(points: number, maxPoints: number): Treat {
  const share = maxPoints === 0 ? 0 : points / maxPoints;
  if (share >= 0.9) return 'colaci';
  if (share >= 0.7) return 'covrigi';
  if (share >= 0.4) return 'mere';
  return 'nuci';
}

function startHouse(state: CarolersState, house: number): void {
  state.house = house;
  state.carol = carolForHouse(house);
  state.notes = chartFor(state.carol, house);
  state.clock = 0;
  state.houseScore = 0;
  state.gazdaClock = 0;
  state.lastJudgement = undefined;
  state.phase = 'playing';
}

export function createState(): CarolersState {
  const state: CarolersState = {
    house: 0,
    carol: carolForHouse(0),
    clock: 0,
    notes: [],
    houseScore: 0,
    treats: [],
    score: 0,
    phase: 'playing',
    gazdaClock: 0,
    notesToPlay: [],
  };
  startHouse(state, 0);
  return state;
}

function mark(state: CarolersState, chartNote: ChartNote, result: Judgement): void {
  chartNote.result = result;
  state.houseScore += POINTS[result];
  state.score += POINTS[result];
  state.lastJudgement = { result, at: state.clock };
  state.notesToPlay.push({
    note: chartNote.note,
    beats: chartNote.beats,
    voice: result === 'miss' ? 'sour' : 'bell',
  });
}

/** Rings the bell: hits the next note if it is close enough. Returns what the press scored. */
export function ring(state: CarolersState): Judgement | undefined {
  if (state.phase !== 'playing') return undefined;
  const next = state.notes.find((n) => !n.result);
  if (!next) return undefined;
  const result = judge(state.clock - next.time);
  if (result === 'miss') {
    // A press with no note at the bell rings sour but costs no note.
    state.notesToPlay.push({ note: next.note, beats: 0.5, voice: 'sour' });
    return undefined;
  }
  mark(state, next, result);
  return result;
}

/** Advances the game by `dt` seconds. */
export function step(state: CarolersState, dt: number): void {
  if (state.phase === 'over') return;

  if (state.phase === 'gazda') {
    state.gazdaClock += dt;
    if (state.gazdaClock < GAZDA_TIME) return;
    if (state.house + 1 < HOUSES) startHouse(state, state.house + 1);
    else state.phase = 'over';
    return;
  }

  state.clock += dt;
  for (const chartNote of state.notes) {
    if (!chartNote.result && state.clock - chartNote.time > GOOD_WINDOW) {
      mark(state, chartNote, 'miss');
    }
  }

  const last = state.notes[state.notes.length - 1];
  if (state.notes.every((n) => n.result) && state.clock >= last.time + END_PAUSE) {
    state.treats.push(treatFor(state.houseScore, state.notes.length * POINTS.perfect));
    state.phase = 'gazda';
    state.gazdaClock = 0;
  }
}

const TREAT_NAMES: Record<Treat, string> = {
  nuci: 'Nuci (walnuts)',
  mere: 'Mere (apples)',
  covrigi: 'Covrigi (pretzels)',
  colaci: 'Colaci (sweet bread)',
};

const TRACK_Y = HEIGHT - 60;
const BELL_X = 110;
/** How far a note scrolls each second, in pixels. */
const PIXELS_PER_SECOND = 260;
const HOUSE = { x: 470, y: 150, width: 260, height: 190 } as const;
const DOOR = { x: HOUSE.x + 150, y: HOUSE.y + 80, width: 60, height: 110 } as const;
const GROUND_Y = HOUSE.y + HOUSE.height;
const KIDS = [180, 240, 300];

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = turn + (i * Math.PI) / 8;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

function drawScene(ctx: CanvasRenderingContext2D, state: CarolersState, time: number) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Stars over the village.
  ctx.fillStyle = colors.muted;
  for (let i = 0; i < 40; i++) {
    circle(ctx, (i * 197) % WIDTH, 10 + ((i * 89) % 120), 1.2);
  }

  // Snow on the street.
  ctx.fillStyle = colors.snow;
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);

  // A pine at the edge of the yard.
  ctx.fillStyle = colors.pine;
  ctx.beginPath();
  ctx.moveTo(HOUSE.x - 50, HOUSE.y + 30);
  ctx.lineTo(HOUSE.x - 85, GROUND_Y);
  ctx.lineTo(HOUSE.x - 15, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // The house, with snow on the roof.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(HOUSE.x, HOUSE.y, HOUSE.width, HOUSE.height);
  ctx.fillStyle = colors.wood;
  ctx.beginPath();
  ctx.moveTo(HOUSE.x - 20, HOUSE.y);
  ctx.lineTo(HOUSE.x + HOUSE.width / 2, HOUSE.y - 90);
  ctx.lineTo(HOUSE.x + HOUSE.width + 20, HOUSE.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.snow;
  ctx.beginPath();
  ctx.moveTo(HOUSE.x - 20, HOUSE.y);
  ctx.lineTo(HOUSE.x + HOUSE.width / 2, HOUSE.y - 90);
  ctx.lineTo(HOUSE.x + HOUSE.width + 20, HOUSE.y);
  ctx.lineTo(HOUSE.x + HOUSE.width / 2, HOUSE.y - 70);
  ctx.closePath();
  ctx.fill();

  // The lit window, with an embroidered sill.
  ctx.fillStyle = colors.accent;
  ctx.fillRect(HOUSE.x + 30, HOUSE.y + 50, 80, 70);
  ctx.fillStyle = colors.wood;
  ctx.fillRect(HOUSE.x + 68, HOUSE.y + 50, 4, 70);
  ctx.fillRect(HOUSE.x + 30, HOUSE.y + 83, 80, 4);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(HOUSE.x + 26 + i * 11, HOUSE.y + 120, 11, 6);
  }

  // The door opens when the gazda comes out.
  const open = state.phase === 'gazda' ? Math.min(state.gazdaClock / 0.5, 1) : 0;
  ctx.fillStyle = colors.accent;
  ctx.fillRect(DOOR.x, DOOR.y, DOOR.width, DOOR.height);
  ctx.fillStyle = colors.wood;
  ctx.fillRect(DOOR.x, DOOR.y, DOOR.width * (1 - open * 0.8), DOOR.height);
  if (open > 0) {
    // The gazda in the doorway, in a white ie with a red belt.
    const gx = DOOR.x + DOOR.width / 2 + 8;
    ctx.fillStyle = colors.stripeB;
    ctx.fillRect(gx - 14, DOOR.y + 40, 28, 70);
    ctx.fillStyle = colors.stripeA;
    ctx.fillRect(gx - 14, DOOR.y + 70, 28, 6);
    ctx.fillStyle = colors.snow;
    circle(ctx, gx, DOOR.y + 28, 13);
    ctx.fillStyle = colors.soot;
    ctx.fillRect(gx - 14, DOOR.y + 12, 28, 8);
  }

  // The kids in winter coats, bobbing to the carol.
  const coats = [colors.stripeA, colors.pine, colors.surface];
  KIDS.forEach((x, i) => {
    const bob = state.phase === 'playing' ? Math.abs(Math.sin(time * 4 + i)) * 3 : 0;
    const y = GROUND_Y - bob;
    ctx.fillStyle = coats[i];
    ctx.beginPath();
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x - 12, y - 50);
    ctx.lineTo(x + 12, y - 50);
    ctx.lineTo(x + 18, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.stripeB;
    ctx.fillRect(x - 13, y - 52, 26, 5);
    ctx.fillStyle = colors.snow;
    circle(ctx, x, y - 62, 11);
    ctx.fillStyle = coats[(i + 1) % coats.length];
    ctx.beginPath();
    ctx.arc(x, y - 64, 11, Math.PI, 0);
    ctx.fill();
  });

  // The Steaua: a paper star on a pole, carried by the first kid.
  const pole = KIDS[0] + 20;
  ctx.fillStyle = colors.wood;
  ctx.fillRect(pole - 2, GROUND_Y - 130, 4, 100);
  ctx.fillStyle = colors.accent;
  drawStar(ctx, pole, GROUND_Y - 140, 24, time * 0.8);
  ctx.fillStyle = colors.stripeA;
  circle(ctx, pole, GROUND_Y - 140, 8);
}

function drawTrack(ctx: CanvasRenderingContext2D, state: CarolersState) {
  const { colors } = theme;

  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, TRACK_Y - 30, WIDTH, 60);

  // The good and perfect windows around the bell.
  ctx.fillStyle = colors.ice;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(
    BELL_X - GOOD_WINDOW * PIXELS_PER_SECOND,
    TRACK_Y - 30,
    GOOD_WINDOW * PIXELS_PER_SECOND * 2,
    60,
  );
  ctx.globalAlpha = 1;
  ctx.fillStyle = colors.accent;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(
    BELL_X - PERFECT_WINDOW * PIXELS_PER_SECOND,
    TRACK_Y - 30,
    PERFECT_WINDOW * PIXELS_PER_SECOND * 2,
    60,
  );
  ctx.globalAlpha = 1;

  // The bell.
  const rung = state.lastJudgement && state.clock - state.lastJudgement.at < 0.15;
  ctx.fillStyle = rung ? colors.snow : colors.accent;
  ctx.beginPath();
  ctx.moveTo(BELL_X - 16, TRACK_Y + 14);
  ctx.quadraticCurveTo(BELL_X - 16, TRACK_Y - 20, BELL_X, TRACK_Y - 20);
  ctx.quadraticCurveTo(BELL_X + 16, TRACK_Y - 20, BELL_X + 16, TRACK_Y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.wood;
  circle(ctx, BELL_X, TRACK_Y + 16, 4);

  // The carol's notes, scrolling towards the bell.
  for (const chartNote of state.notes) {
    if (chartNote.result && chartNote.result !== 'miss') continue;
    const x = BELL_X + (chartNote.time - state.clock) * PIXELS_PER_SECOND;
    if (x < -20 || x > WIDTH + 20) continue;
    ctx.fillStyle = chartNote.result === 'miss' ? colors.soot : colors.stripeB;
    circle(ctx, x, TRACK_Y, 12);
    ctx.fillStyle = chartNote.result === 'miss' ? colors.muted : colors.stripeA;
    circle(ctx, x, TRACK_Y, 6);
  }

  if (state.lastJudgement && state.clock - state.lastJudgement.at < 0.6) {
    const { result } = state.lastJudgement;
    ctx.fillStyle =
      result === 'perfect' ? colors.accent : result === 'good' ? colors.ice : colors.danger;
    ctx.font = canvasFont('body', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(
      result === 'perfect' ? 'Perfect!' : result === 'good' ? 'Good' : 'Miss',
      BELL_X,
      TRACK_Y - 40,
    );
  }
}

function drawHud(ctx: CanvasRenderingContext2D, state: CarolersState) {
  const { colors } = theme;
  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`House ${state.house + 1}/${HOUSES}`, 16, 30);
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${state.score}`, WIDTH - 16, 30);
  ctx.textAlign = 'center';
  ctx.font = canvasFont('small');
  ctx.fillStyle = colors.muted;
  ctx.fillText(state.carol.name, WIDTH / 2, 30);
}

function drawGazda(ctx: CanvasRenderingContext2D, state: CarolersState) {
  const { colors } = theme;
  const treat = state.treats[state.treats.length - 1];
  ctx.fillStyle = colors.background;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(WIDTH / 2 - 200, 60, 400, 70);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = colors.accent;
  ctx.font = canvasFont('body', 'bold');
  ctx.fillText('The gazda gives you', WIDTH / 2, 88);
  ctx.fillStyle = colors.text;
  ctx.fillText(TREAT_NAMES[treat], WIDTH / 2, 116);
}

function drawOver(ctx: CanvasRenderingContext2D, state: CarolersState) {
  const { colors } = theme;
  ctx.fillStyle = colors.background;
  ctx.globalAlpha = 0.88;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = colors.accent;
  ctx.font = canvasFont('title', 'bold');
  ctx.fillText(`Pockets full! You scored ${state.score}`, WIDTH / 2, 130);
  ctx.font = canvasFont('body');
  state.treats.forEach((treat, i) => {
    ctx.fillStyle = colors.text;
    ctx.fillText(`House ${i + 1}: ${TREAT_NAMES[treat]}`, WIDTH / 2, 200 + i * 36);
  });
  ctx.fillStyle = colors.muted;
  ctx.fillText('Click to carol again', WIDTH / 2, 360);
}

function draw(ctx: CanvasRenderingContext2D, state: CarolersState, time: number) {
  drawScene(ctx, state, time);
  drawTrack(ctx, state);
  drawHud(ctx, state);
  if (state.phase === 'gazda') drawGazda(ctx, state);
  if (state.phase === 'over') drawOver(ctx, state);
}

export const carolers: CarnivalGame = {
  id: 'carolers',
  name: 'Colindătorii',
  description:
    'Carol from house to house on Christmas Eve: ring the notes in time and the gazda fills your pockets.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const press = () => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        ring(state);
      }
    };
    const onDown = () => press();
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      event.preventDefault();
      if (!event.repeat) press();
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't skip a whole carol.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      for (const { note, beats, voice } of state.notesToPlay) playNote(note, { beats, voice });
      state.notesToPlay = [];
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(carolers.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, time / 1000);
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

export default carolers;
