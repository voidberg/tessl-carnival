import { describe, expect, it } from 'vitest';
import {
  FIRST_TUNE_LENGTH,
  ICICLES,
  NOTES,
  NOTE_SECONDS,
  PAUSE_SECONDS,
  POINTS_PER_NOTE,
  SPARES,
  createState,
  growTune,
  icicleAt,
  playIcicle,
  step,
  type IciclesState,
} from './game';

/** A random source that walks through the given values, over and over. */
function sequence(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

/** Steps until the roof has finished its tune and it's the player's turn. */
function listenToTune(state: IciclesState) {
  for (let i = 0; i < 1000 && state.phase === 'listening'; i++) step(state, 0.05);
  expect(state.phase).toBe('answering');
}

function playBack(state: IciclesState) {
  for (const icicle of [...state.tune]) playIcicle(state, icicle);
}

/** An icicle that isn't the next note of the tune. */
function wrongIcicle(state: IciclesState) {
  return (state.tune[state.answered] + 1) % NOTES.length;
}

describe('icicles', () => {
  it('hangs six icicles, longest lowest, from C5 to C6', () => {
    expect(NOTES).toEqual(['C5', 'D5', 'E5', 'G5', 'A5', 'C6']);
    for (let i = 1; i < ICICLES.length; i++) {
      expect(ICICLES[i].length).toBeLessThan(ICICLES[i - 1].length);
    }
  });

  it('starts with a three note tune, three spares and no score', () => {
    const state = createState(sequence(0, 0.5, 0.99));
    expect(state.tune).toEqual([0, 3, 5]);
    expect(state.tune).toHaveLength(FIRST_TUNE_LENGTH);
    expect(state.spares).toBe(SPARES);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('listening');
  });

  it('grows the same tune by one note at the end', () => {
    const state = createState(sequence(0.1, 0.2, 0.3, 0.9));
    const before = [...state.tune];
    growTune(state);
    expect(state.tune).toEqual([...before, 5]);
  });

  it('plays the tune note by note, each icicle glowing as its note plays', () => {
    const state = createState(sequence(0, 0.2, 0.4));
    step(state, PAUSE_SECONDS);
    expect(state.notesToPlay).toEqual([{ note: 'C5', voice: 'bell' }]);
    expect(state.glow?.icicle).toBe(0);

    step(state, NOTE_SECONDS);
    expect(state.notesToPlay.map((n) => n.note)).toEqual(['C5', 'D5']);
    expect(state.glow?.icicle).toBe(1);

    step(state, NOTE_SECONDS);
    expect(state.notesToPlay.map((n) => n.note)).toEqual(['C5', 'D5', 'E5']);
    expect(state.phase).toBe('listening');

    step(state, NOTE_SECONDS);
    expect(state.phase).toBe('answering');
  });

  it('ignores input while the roof plays the tune', () => {
    const state = createState();
    step(state, PAUSE_SECONDS);
    expect(playIcicle(state, state.tune[0])).toBe(false);
    expect(playIcicle(state, wrongIcicle(state))).toBe(false);
    expect(state.score).toBe(0);
    expect(state.spares).toBe(SPARES);
    expect(state.answered).toBe(0);
  });

  it('plays the icicle and scores a right note', () => {
    const state = createState(sequence(0.6));
    listenToTune(state);
    state.notesToPlay = [];
    expect(playIcicle(state, 3)).toBe(true);
    expect(state.notesToPlay).toEqual([{ note: 'G5', voice: 'bell' }]);
    expect(state.score).toBe(POINTS_PER_NOTE);
    expect(state.answered).toBe(1);
  });

  it('scores a bonus for a whole tune, then plays the tune one note longer', () => {
    const state = createState();
    listenToTune(state);
    playBack(state);
    expect(state.score).toBe(3 * POINTS_PER_NOTE + 3 * POINTS_PER_NOTE);
    expect(state.longest).toBe(3);
    expect(state.tune).toHaveLength(4);
    expect(state.phase).toBe('listening');

    listenToTune(state);
    playBack(state);
    expect(state.score).toBe(60 + 4 * POINTS_PER_NOTE + 4 * POINTS_PER_NOTE);
    expect(state.longest).toBe(4);
  });

  it('snaps a spare on a wrong note, plays it sour and replays the same tune', () => {
    const state = createState();
    listenToTune(state);
    playIcicle(state, state.tune[0]);
    const tune = [...state.tune];
    state.notesToPlay = [];

    const wrong = wrongIcicle(state);
    expect(playIcicle(state, wrong)).toBe(false);
    expect(state.notesToPlay).toEqual([{ note: NOTES[wrong], voice: 'sour' }]);
    expect(state.spares).toBe(SPARES - 1);
    expect(state.falling).toHaveLength(1);
    expect(state.score).toBe(POINTS_PER_NOTE);
    expect(state.phase).toBe('listening');
    expect(state.answered).toBe(0);
    expect(state.tune).toEqual(tune);

    state.notesToPlay = [];
    listenToTune(state);
    expect(state.notesToPlay.map((n) => n.note)).toEqual(tune.map((i) => NOTES[i]));
  });

  it('ends the round when the last spare snaps', () => {
    const state = createState();
    for (let i = 0; i < SPARES; i++) {
      listenToTune(state);
      playIcicle(state, wrongIcicle(state));
    }
    expect(state.spares).toBe(0);
    expect(state.phase).toBe('over');

    expect(playIcicle(state, state.tune[0])).toBe(false);
    step(state, 5);
    expect(state.phase).toBe('over');
    expect(state.notesToPlay.filter((n) => n.voice === 'bell')).toHaveLength(
      FIRST_TUNE_LENGTH * SPARES,
    );
  });

  it('keeps the longest tune played back when the round ends', () => {
    const state = createState();
    listenToTune(state);
    playBack(state);
    for (let i = 0; i < SPARES; i++) {
      listenToTune(state);
      playIcicle(state, wrongIcicle(state));
    }
    expect(state.phase).toBe('over');
    expect(state.longest).toBe(3);
    expect(state.score).toBe(60);
  });

  it('finds the icicle under a click, and none between or below them', () => {
    const icicle = ICICLES[2];
    expect(icicleAt(icicle.x, 200)).toBe(2);
    expect(icicleAt(ICICLES[5].x, 210)).toBe(5);
    expect(icicleAt(icicle.x, 480)).toBe(-1);
    expect(icicleAt(790, 200)).toBe(-1);
  });
});
