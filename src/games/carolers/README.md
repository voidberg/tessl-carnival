# Colindătorii

On Ajun, Christmas Eve, children go from house to house singing colinde, and
the gazda gives them treats. Lead the carollers down the snowy street, ring the
notes in time, and come home with your pockets full.

## How to play

- A round is three houses. At each house the kids sing a carol from the
  carnival's `carols`, and each house's carol is a little faster than the one
  before (15% faster each time).
- The carol's notes scroll along the track towards the bell. Press **Space**,
  or click or tap the canvas, as a note reaches the bell. The bell rings that
  note.
- A note that passes the bell without a ring plays sour. A press with no note
  at the bell also plays sour, but costs you nothing.
- When a carol ends, the gazda comes to the door with your treats.
- The end screen shows the treats from each house and your score. Click to
  carol again.

## Scoring

Each note is scored by how close to the bell you ring it:

| Timing                    | Points |
| ------------------------- | ------ |
| **Perfect**, within 60 ms | 3      |
| **Good**, within 150 ms   | 1      |
| **Miss**                  | 0      |

The gazda's treat depends on the share of the carol's best possible points
(3 per note) you scored at that house:

| Share       | Treat                |
| ----------- | -------------------- |
| under 40%   | Nuci (walnuts)       |
| 40% to 69%  | Mere (apples)        |
| 70% to 89%  | Covrigi (pretzels)   |
| 90% or more | Colaci (sweet bread) |

Your score is the total points across the three houses. It is saved to the
carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `ring`, `step`, `judge`, `treatFor`,
  `chartFor`, `secondsPerBeat`) and the `carolers` entry, the default export the
  midway finds.
- `game.test.ts`: tests for the game logic.
