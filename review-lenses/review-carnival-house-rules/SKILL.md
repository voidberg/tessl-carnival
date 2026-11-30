---
name: review-carnival-house-rules
description: Review a change to a carnival game for the house rules in AGENTS.md that the build does not enforce: registering on the midway, reporting scores through the shared scores module, drawing with the carnival's theme, and playing sound through the shared sound module. Use as one lens in a code review run on changes under src/games/.
---

# Review lens: Carnival House Rules

Review changed game code under `src/games/` against house rules 1 to 3 and 8 in the root `AGENTS.md`, for what each rule protects on the midway.

## Scope

- **Registration** Whether a game reaches the midway the way every other game does: a folder `src/games/<game-id>/` whose `game.ts` default-exports its `CarnivalGame`, with an `id` matching the folder, found by `src/games/index.ts` without anyone editing that file or `src/midway/`.
- **Scores** Whether a game reports each round's result once, through `recordScore(game.id, score)` from `src/carnival`, so the best score on its booth card sees it. A game that stores scores itself, reads or writes browser storage, or keeps its own high score table splits the record the midway shows.
- **Theme** Whether a game takes its colours, fonts and sizes from `theme` and `canvasFont` in `src/carnival/theme.ts`, so its booth looks like it belongs and a change to the theme reaches it.
- **Sound** Whether a game plays every note through `playNote` from `src/carnival`, so the midway's mute button silences it, and whether its logic only puts the notes it wants played in its state, such as a `notesToPlay` list, for `start` to pass to `playNote` and clear, so `game.test.ts` can check which notes a move plays.

## Method

Read the rules in the root `AGENTS.md` first; they are the standard, and this lens only applies rules 1 to 3 and 8.

For registration, start at each changed or new `game.ts` and check its default export and `id` against its folder name. Also read any change to `src/games/index.ts` that singles out one game.

For scores, follow each round from where it ends to where its score goes. Count how many times `recordScore` can run for one round, and check that the id passed is the game's own `id` rather than a string typed out again.

For theme, read every colour, font and size a game hands to the canvas or the DOM, and trace it back to `theme` or `canvasFont`. A value computed from the theme, such as a theme colour with alpha added or a size scaled from a theme size, is from the theme.

For sound, search each changed game for `AudioContext`, `webkitAudioContext`, `new Audio(`, `<audio>` elements and imported sound files, and for every call to `playNote`. Follow each `playNote` call back to the function it sits in: it belongs in `start` or code that only `start` runs, such as the animation loop or a listener, not in an exported logic function that the tests call.

## Threshold

Report a game that bypasses the shared scores module or the theme, records a round more than once or not at all, or reaches the midway by any route other than its own folder's `game.ts`.

Report a game that creates an `AudioContext`, uses `new Audio(...)` or plays sound any other way than through `playNote`, and a game that calls `playNote` from its logic functions instead of from `start`. Do not report a game that plays no sound at all: sound is welcome, not required.

State consequences as the code has them. A `game.ts` with no default export, or an `id` that differs from its folder name, makes `src/games/index.ts` throw when the midway loads, so no game opens and `src/games/index.test.ts` fails. That makes both a failing check rather than a review finding: report them only if the change also alters that check.

Sound played outside the shared module ignores the mute button: a player who muted the carnival still hears that game. A `playNote` call inside a logic function still plays, and still respects mute, but the tests can no longer check which notes a move plays, and a test run calls into Web Audio. Say that, and no more.

Do not report:

- Code outside `src/games/`. `src/carnival/` defines the theme, the scores module and the sound module, and `src/midway/palette.ts` has its own scenery colours.
- Test data in `game.test.ts`, including literal colours, fonts, scores or notes used as fixtures.
- Anything lint, the type-checker or the tests already enforce, such as the `CarnivalGame` shape or a kebab-case `id`.
- House rules 4 to 7, testability, cleanup, READMEs and the scope of a change, or general code quality. They belong to `review-maintainability-and-code-quality` and the other lenses in the set.

## Reporting

- Name the house rule, the file and line, and what the player or the midway gets wrong because of it: a score missing from the booth card, a round counted twice, a booth that no longer matches the theme, a game the mute button does not silence.
- State the fix in the carnival's own terms: the `theme` key or `canvasFont` size to use, where in the round to call `recordScore`, the storage or audio code to delete, the notes to put in the state for `start` to pass to `playNote`.
- Point to `src/games/water-cannon/` when it already does the thing correctly.
