# Ice Fishing

A winter take on hook a duck: fish swim round under a hole cut in a frozen
pond, and you drop your hook through it to catch them as they pass.

## How to play

- Move the mouse to hold the hook over the hole, and click to lower it.
- The hook takes a moment to go down. If a fish is under it when it reaches the
  bottom, it bites, and the hook brings it back up.
- You have 10 casts. The round ends when the last cast is back up.
- Click again on the game over screen to play another round.

## Scoring

Each fish has a number on its side, and catching it scores that number. A fish
you catch slips back into the water, so you can catch it again.

| Loop  | Way round       | Fish on it             |
| ----- | --------------- | ---------------------- |
| Outer | Clockwise, slow | 10, 20, 10, 30, 10, 20 |
| Inner | The other, fast | 50, 30, 50             |

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `aim`, `cast`, `step`, `fishAt`) and the
  `iceFishing` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
