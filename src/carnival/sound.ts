export type Voice = 'bell' | 'sour';

export interface PlayNoteOptions {
  /** How long the note lasts. One beat is about 0.3 seconds. Default 1. */
  beats?: number;
  /** 'bell' (the default) for a clear music box note, 'sour' for a mistake. */
  voice?: Voice;
}

export interface CarolNote {
  note: string;
  beats: number;
}

export interface Carol {
  name: string;
  notes: readonly CarolNote[];
}

type MuteStorage = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'tessl-carnival:muted';
const SECONDS_PER_BEAT = 0.3;
const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Frequency in Hz of a note in scientific pitch notation, e.g. 'A4' → 440, 'C#5', 'Bb3'. */
export function noteFrequency(note: string): number {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!match) throw new Error(`Not a note: ${note}`);
  const [, letter, accidental, octave] = match;
  const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  const midi = (Number(octave) + 1) * 12 + SEMITONES[letter] + shift;
  return 440 * 2 ** ((midi - 69) / 12);
}

function memoryStorage(): MuteStorage {
  const memory = new Map<string, string>();
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => void memory.set(key, value),
  };
}

function browserAudio(): AudioContext | undefined {
  return typeof AudioContext === 'undefined' ? undefined : new AudioContext();
}

function bell(ctx: AudioContext, frequency: number, seconds: number) {
  const start = ctx.currentTime;
  const end = start + seconds;
  // A sine for the note and a quieter, quicker overtone for the music box ting.
  for (const [multiple, peak, fade] of [
    [1, 0.3, seconds],
    [4, 0.06, seconds / 3],
  ]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency * multiple;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + fade);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(end);
  }
}

function sour(ctx: AudioContext, frequency: number, seconds: number) {
  const start = ctx.currentTime;
  const end = start + Math.min(seconds, 0.3);
  // Two sawtooths a little out of tune with each other buzz, and sag flat.
  for (const detune of [-60, -20]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.linearRampToValueAtTime(frequency * 0.85, end);
    osc.detune.value = detune;
    gain.gain.setValueAtTime(0.08, start);
    gain.gain.linearRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(end);
  }
}

export function createSound(
  storage: MuteStorage,
  createContext: () => AudioContext | undefined = browserAudio,
) {
  let store = storage;
  let context: AudioContext | undefined;

  function isMuted(): boolean {
    try {
      return store.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  function setMuted(muted: boolean) {
    try {
      store.setItem(STORAGE_KEY, String(muted));
    } catch {
      // Storage can refuse a write. Keep the setting for this page load only.
      store = memoryStorage();
      store.setItem(STORAGE_KEY, String(muted));
    }
  }

  function playNote(note: string, { beats = 1, voice = 'bell' }: PlayNoteOptions = {}) {
    if (isMuted()) return;
    const frequency = noteFrequency(note);
    try {
      // Browsers only allow sound after a click or key press, so the context
      // starts on the first note rather than when the page loads.
      context ??= createContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume().catch(() => {});
      const play = voice === 'sour' ? sour : bell;
      play(context, frequency, beats * SECONDS_PER_BEAT);
    } catch {
      // Web Audio is missing or blocked: play nothing rather than stop a game.
    }
  }

  return { playNote, setMuted, isMuted };
}

function browserStorage(): MuteStorage {
  try {
    return window.localStorage;
  } catch {
    // Private windows and test runs: keep the setting for this page load only.
    return memoryStorage();
  }
}

const sound = createSound(browserStorage());

/** Every game plays its notes through here. */
export const playNote = sound.playNote;
export const setMuted = sound.setMuted;
export const isMuted = sound.isMuted;

/** Traditional Romanian carols, a quarter note to a beat, for games to play note by note. */
export const carols: readonly Carol[] = [
  {
    // The traditional tune as D. G. Kiriac set it, in G major: the first verse
    // with its repeat.
    name: 'O, ce veste minunată',
    notes: [
      // O, ce veste minunată
      { note: 'D4', beats: 0.5 },
      { note: 'D4', beats: 0.5 },
      { note: 'G4', beats: 1 },
      { note: 'G4', beats: 1 },
      { note: 'A4', beats: 1 },
      { note: 'C5', beats: 1 },
      { note: 'B4', beats: 2 },
      { note: 'A4', beats: 1 },
      // În Betleem ni s-arată
      { note: 'D4', beats: 0.5 },
      { note: 'D4', beats: 0.5 },
      { note: 'G4', beats: 1 },
      { note: 'G4', beats: 1 },
      { note: 'A4', beats: 1 },
      { note: 'C5', beats: 1 },
      { note: 'B4', beats: 2 },
      { note: 'A4', beats: 2 },
      // Că a născut prunc, Prunc din Duhul Sfânt, Fecioară curată
      { note: 'D5', beats: 1.5 },
      { note: 'B4', beats: 0.5 },
      { note: 'C5', beats: 0.5 },
      { note: 'B4', beats: 0.5 },
      { note: 'A4', beats: 1 },
      { note: 'B4', beats: 1.5 },
      { note: 'C5', beats: 0.5 },
      { note: 'B4', beats: 0.5 },
      { note: 'A4', beats: 0.5 },
      { note: 'G4', beats: 1 },
      { note: 'F#4', beats: 0.5 },
      { note: 'G4', beats: 0.5 },
      { note: 'A4', beats: 0.5 },
      { note: 'B4', beats: 0.5 },
      { note: 'A4', beats: 1.5 },
      { note: 'G4', beats: 0.5 },
      { note: 'B4', beats: 2 },
      // The repeat
      { note: 'D5', beats: 1.5 },
      { note: 'B4', beats: 0.5 },
      { note: 'C5', beats: 0.5 },
      { note: 'B4', beats: 0.5 },
      { note: 'A4', beats: 1 },
      { note: 'B4', beats: 1.5 },
      { note: 'C5', beats: 0.5 },
      { note: 'B4', beats: 0.5 },
      { note: 'A4', beats: 0.5 },
      { note: 'G4', beats: 1 },
      { note: 'F#4', beats: 0.5 },
      { note: 'G4', beats: 0.5 },
      { note: 'A4', beats: 0.5 },
      { note: 'B4', beats: 0.5 },
      { note: 'A4', beats: 1.5 },
      { note: 'G4', beats: 0.5 },
      { note: 'G4', beats: 2 },
    ],
  },
];
