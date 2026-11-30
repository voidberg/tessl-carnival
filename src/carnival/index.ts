export { createRegistry, type CarnivalGame } from './registry';
export { recordScore, bestScore, topScores, createScoreBoard, type ScoreEntry } from './scores';
export { prizeFor, type PrizeTier } from './prizes';
export { theme, canvasFont, applyTheme } from './theme';
export {
  playNote,
  setMuted,
  isMuted,
  noteFrequency,
  carols,
  type Carol,
  type CarolNote,
  type PlayNoteOptions,
  type Voice,
} from './sound';
