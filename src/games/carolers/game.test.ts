import { describe, expect, it } from 'vitest';
import { carols } from '../../carnival';
import {
  GAZDA_TIME,
  HOUSES,
  LEAD_IN,
  POINTS,
  chartFor,
  createState,
  judge,
  ring,
  secondsPerBeat,
  step,
  treatFor,
  type CarolersState,
} from './game';

/** Moves the clock to `time` on the house's clock without passing any note. */
function at(state: CarolersState, time: number): void {
  state.clock = time;
}

/** Plays out the current house, ringing every note at `offset` seconds from it. */
function singHouse(state: CarolersState, offset: number | undefined): void {
  for (const chartNote of state.notes) {
    if (offset === undefined) continue;
    at(state, chartNote.time + offset);
    ring(state);
  }
  while (state.phase === 'playing') step(state, 0.05);
}

function finishGazda(state: CarolersState): void {
  step(state, GAZDA_TIME);
}

describe('carolers', () => {
  it('starts at the first house with no score', () => {
    const state = createState();
    expect(state.house).toBe(0);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.notes).toHaveLength(state.carol.notes.length);
    expect(state.notes[0].time).toBe(LEAD_IN);
  });

  it('judges within 60 ms as perfect, within 150 ms as good, and further as a miss', () => {
    expect(judge(0)).toBe('perfect');
    expect(judge(0.06)).toBe('perfect');
    expect(judge(-0.06)).toBe('perfect');
    expect(judge(0.061)).toBe('good');
    expect(judge(-0.15)).toBe('good');
    expect(judge(0.151)).toBe('miss');
    expect(judge(-0.3)).toBe('miss');
  });

  it('scores 3 points for a perfect hit and rings that note', () => {
    const state = createState();
    at(state, state.notes[0].time + 0.02);
    expect(ring(state)).toBe('perfect');
    expect(state.score).toBe(POINTS.perfect);
    expect(POINTS.perfect).toBe(3);
    expect(state.notesToPlay).toEqual([
      { note: state.notes[0].note, beats: state.notes[0].beats, voice: 'bell' },
    ]);
  });

  it('scores 1 point for a good hit', () => {
    const state = createState();
    at(state, state.notes[0].time - 0.1);
    expect(ring(state)).toBe('good');
    expect(state.score).toBe(1);
  });

  it('scores nothing and plays a sour note when a note passes the bell unrung', () => {
    const state = createState();
    at(state, state.notes[0].time + 0.14);
    step(state, 0.02);
    expect(state.notes[0].result).toBe('miss');
    expect(state.score).toBe(0);
    expect(state.notesToPlay).toEqual([
      { note: state.notes[0].note, beats: state.notes[0].beats, voice: 'sour' },
    ]);
  });

  it('rings sour without using up a note when no note is at the bell', () => {
    const state = createState();
    at(state, state.notes[0].time - 0.5);
    expect(ring(state)).toBeUndefined();
    expect(state.notes[0].result).toBeUndefined();
    expect(state.score).toBe(0);
    expect(state.notesToPlay[0].voice).toBe('sour');
  });

  it('plays the whole carol when every note is hit in time', () => {
    const state = createState();
    const played: string[] = [];
    for (const chartNote of state.notes) {
      at(state, chartNote.time);
      ring(state);
      played.push(...state.notesToPlay.map((n) => n.note));
      state.notesToPlay = [];
    }
    expect(played).toEqual(carols[0].notes.map((n) => n.note));
  });

  it('gives treats by how well the house was sung', () => {
    expect(treatFor(0, 30)).toBe('nuci');
    expect(treatFor(11, 30)).toBe('nuci');
    expect(treatFor(12, 30)).toBe('mere');
    expect(treatFor(21, 30)).toBe('covrigi');
    expect(treatFor(27, 30)).toBe('colaci');
    expect(treatFor(30, 30)).toBe('colaci');
  });

  it('brings out the gazda with colaci after a perfect carol, and nuci after a silent one', () => {
    const state = createState();
    singHouse(state, 0);
    expect(state.phase).toBe('gazda');
    expect(state.treats).toEqual(['colaci']);
    finishGazda(state);
    singHouse(state, undefined);
    expect(state.treats).toEqual(['colaci', 'nuci']);
  });

  it('plays each house a little faster than the one before', () => {
    expect(secondsPerBeat(1)).toBeLessThan(secondsPerBeat(0));
    expect(secondsPerBeat(2)).toBeLessThan(secondsPerBeat(1));
    const first = chartFor(carols[0], 0);
    const second = chartFor(carols[0], 1);
    const length = (chart: typeof first) => chart[chart.length - 1].time - chart[0].time;
    expect(length(second)).toBeLessThan(length(first));

    const state = createState();
    singHouse(state, 0);
    finishGazda(state);
    expect(state.house).toBe(1);
    expect(length(state.notes)).toBeCloseTo(length(second));
  });

  it('ends the round after three houses with the points from all of them', () => {
    const state = createState();
    for (let house = 0; house < HOUSES; house++) {
      expect(state.house).toBe(house);
      singHouse(state, 0.1);
      finishGazda(state);
    }
    expect(state.phase).toBe('over');
    expect(state.treats).toHaveLength(HOUSES);
    const notes = carols[0].notes.length;
    expect(state.score).toBe(HOUSES * notes * POINTS.good);
    expect(ring(state)).toBeUndefined();
  });
});
