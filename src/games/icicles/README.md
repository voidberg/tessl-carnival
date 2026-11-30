# Țurțurii

Six icicles hang from the eaves of a snowy cottage, and each one plays its own
note. The roof plays a tune; you play it back.

## How to play

- The icicles play C5, D5, E5, G5, A5 and C6, from the longest on the left to
  the shortest on the right.
- Each round, the roof plays a tune, and each icicle glows gold as its note
  plays. Clicks and key presses are ignored while it plays.
- Then it's your turn: play the tune back by clicking the icicles, or by
  pressing 1 to 6 (1 is the longest icicle).
- The first tune is three notes long. Each time you play it back, the same tune
  comes back with one more note on the end.
- A wrong icicle plays a sour note, and one of the three spare icicles on the
  gutter snaps and drops into the snow. The roof then plays the same tune again
  from the start.
- When all three spares are gone, the round ends. The end screen shows your
  score and the longest tune you played back. Click to play another round.

## Scoring

- Each right note scores 10 points, even in a tune you then get wrong.
- Playing back a whole tune scores a bonus of 10 points per note in it, so a
  three note tune played back without a mistake is worth 30 + 30 = 60 points.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `growTune`, `playIcicle`, `step`,
  `icicleAt`) and the `icicles` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
