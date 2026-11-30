import { describe, expect, it } from 'vitest';
import { carols, createSound, noteFrequency, playNote } from './sound';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('noteFrequency', () => {
  it('tunes naturals to A4 = 440', () => {
    expect(noteFrequency('A4')).toBe(440);
    expect(noteFrequency('C5')).toBeCloseTo(523.25, 2);
    expect(noteFrequency('C4')).toBeCloseTo(261.63, 2);
  });

  it('raises a sharp and lowers a flat by a semitone', () => {
    expect(noteFrequency('F#4')).toBeCloseTo(369.99, 2);
    expect(noteFrequency('Bb4')).toBeCloseTo(466.16, 2);
    expect(noteFrequency('C#5')).toBeCloseTo(noteFrequency('Db5'), 10);
  });

  it('doubles with each octave', () => {
    expect(noteFrequency('A5')).toBeCloseTo(880, 10);
    expect(noteFrequency('A3')).toBeCloseTo(220, 10);
    expect(noteFrequency('E6')).toBeCloseTo(noteFrequency('E5') * 2, 10);
  });

  it('refuses something that is not a note', () => {
    expect(() => noteFrequency('H4')).toThrow();
    expect(() => noteFrequency('C')).toThrow();
    expect(() => noteFrequency('c4')).toThrow();
  });
});

describe('carols', () => {
  it('has only notes that parse, between C4 and C6, with positive beats', () => {
    expect(carols.length).toBeGreaterThan(0);
    for (const carol of carols) {
      expect(carol.notes.length).toBeGreaterThan(0);
      for (const { note, beats } of carol.notes) {
        const frequency = noteFrequency(note);
        expect(frequency).toBeGreaterThanOrEqual(noteFrequency('C4'));
        expect(frequency).toBeLessThanOrEqual(noteFrequency('C6'));
        expect(beats).toBeGreaterThan(0);
      }
    }
  });
});

describe('playNote', () => {
  it('does nothing and does not throw without Web Audio', () => {
    expect(() => playNote('E5')).not.toThrow();
    expect(() => playNote('E5', { beats: 2, voice: 'sour' })).not.toThrow();
  });

  it('does not throw when the browser blocks Web Audio', () => {
    const sound = createSound(memoryStorage(), () => {
      throw new Error('blocked');
    });
    expect(() => sound.playNote('E5')).not.toThrow();
  });

  it('does not start audio while muted', () => {
    let started = 0;
    const sound = createSound(memoryStorage(), () => {
      started++;
      return undefined;
    });
    sound.setMuted(true);
    sound.playNote('E5');
    expect(started).toBe(0);
    sound.setMuted(false);
    sound.playNote('E5');
    expect(started).toBe(1);
  });
});

describe('muting', () => {
  it('starts unmuted', () => {
    expect(createSound(memoryStorage()).isMuted()).toBe(false);
  });

  it('is remembered by the next page load', () => {
    const storage = memoryStorage();
    createSound(storage).setMuted(true);
    expect(createSound(storage).isMuted()).toBe(true);
    createSound(storage).setMuted(false);
    expect(createSound(storage).isMuted()).toBe(false);
  });

  it('still works for this page load when storage refuses writes', () => {
    const sound = createSound({
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    });
    sound.setMuted(true);
    expect(sound.isMuted()).toBe(true);
  });
});
