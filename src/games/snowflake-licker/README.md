# Fulgi pe limbă

Snowflakes on your tongue: a kid in a knitted căciulă stands in a snowy village
at night with their tongue out. Every snowflake they catch plays the next note
of a carol, so a good run plays the tune.

## How to play

- Move the kid left and right with the arrow keys or A and D, or by moving the
  mouse or a finger across the canvas.
- Snowflakes fall from the sky, swaying gently as they come. Catch one on the
  tip of the tongue to lick it.
- Soot drifts out of the cottage chimney. It's dark and a bit bigger than a
  snowflake: don't lick it.
- The round ends after 60 seconds, or when the kid's last mitten is gone. Snow
  falls a bit faster as the round goes on.
- Click on the end screen to play another round.

## Scoring

| Flake  | Falls  | Points |
| ------ | ------ | ------ |
| Big    | Slowly | 10     |
| Medium |        | 20     |
| Small  | Fast   | 30     |

- **Streak:** each lick in a row adds one to the streak, and a lick's points
  are multiplied by `1 + Math.floor(streak / 5)`, counting that lick. So the
  first four licks score 1×, the fifth to ninth 2×, and so on up to 5× from
  the twentieth.
- A snowflake that reaches the ground unlicked ends the streak. Soot that
  reaches the ground does nothing.
- **Soot:** licking soot plays a sour note, ends the streak and costs one of
  the kid's three mittens, shown in the top corner.
- **The carol:** each lick plays the next note of the current carol from the
  carnival's `carols`. When a carol finishes the next one starts, going back
  to the first after the last. Finishing a whole carol without licking any
  soot during it scores a 100-point bonus.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `step`, `walk`, `moveKidTo`,
  `isLick`, `lick`, `multiplier`) and the `snowflakeLicker` entry, the default
  export the midway finds.
- `game.test.ts`: tests for the game logic.
