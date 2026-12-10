# Gopher Whack — design

## Intent
A third game for the multi-game board. It's a gentle tap game that's easy on the head and enjoyable, not a stress-giver. The board is meant to grow to 15–20 games with shared profiles, so it plugs in like Garden Snake and the board code stays game-agnostic.

## Goals
- Tap gophers popping out of garden holes; avoid rabbits.
- One relaxed timed round, a friendly finish, and a best score the leaderboard can rank.
- Works with mouse and touch, phone to desktop, with no page scrolling during play.

## Non-goals / anti-goals
- No lives, no game-over failure screen, no harsh buzzers, red flashes or countdown panic.
- No difficulty spikes that become frantic. If it feels stressful, it's wrong even if it works.
- No changes to the board beyond registering the game.

## Approaches
1. **Follow Garden Snake's pattern (picked).** A plain DOM/canvas app with pure `logic.ts`, `render.ts`, an `App` class implementing `BoardGameApp`, `stats.ts` per-profile save, and `boardEntry.ts` with a `GameDescriptor`. It's proven, testable and consistent.
2. Phaser scene like Maze and Rabbits. It's heavier, and its scene plumbing doesn't fit the board's app model as cleanly as Snake's does.
3. A shared mini-game framework extracted first. That's premature with only two DOM games, so it can be revisited once Hen Catch exists.

## Gameplay (agreed)
- **Round:** 60 s. Time is shown as a sun crossing the sky, not a numeric countdown.
- **Grid:** 3×3 holes, thumb-sized.
- **Pace:** at the start a gopher stays up ~1.5 s with one up at a time; by the end ~0.9 s with at most two up. The ramp is smooth.
- **Rabbits:** they appear sometimes. A tap costs −1 (score floors at 0), and the rabbit does an offended wiggle. A missed gopher just ducks down with no penalty.
- **Bonuses:** 3 gophers in a row gives +1. A rare straw-hat gopher is worth 3.
- **Finish screen:** score, "Gophers bonked: N", and best (with a gentle "new best!" when it applies). Buttons for play again and back to games.
- **Pause:** a pause button plus Escape or a hidden tab. It resumes where it left off.

## Time bonus and penalty (added 2026-12-10, agreed)
- Every 10 gophers bonked in a round (running total, hat gophers count; a miss never resets it) adds 5 s. The sun visibly drifts back a little and a small "+5s ☀︎" floats up.
- Every 3 rabbits tapped in a round (running total) takes 5 s off. The sun quietly hops forward, with no buzzer, red or flash.
- Only rabbit taps count as wrong. Empty-hole taps are never penalised.
- The round never exceeds 90 s in total. If a penalty would leave no time, the round ends gently (normal finish screen).
- Pace ramp and sun stay tied to the round's progress, so a longer round stays calm.

## Board integration
- `id: 'gopher-whack'`, own card SVG, added to `GAMES` in `src/board/catalog.ts` and to the app map in `src/main.ts`.
- `standing`: score = best round score. Stats column: rounds played.
- `cardStats`: best score, rounds played, gophers bonked.
- Per-profile storage via `profiles.gameStorage(id)`. Sounds reuse the existing farm SFX through a `sounds` dependency, as Snake does (bonk → collect, hat gopher → clean, rabbit → a soft cue, not `danger`).

## Left to the builder
- Exact spawn timing curve, rabbit frequency (~1 in 6 suggested), hat-gopher frequency (~1 in 15).
- Art (drawn on canvas or SVG, garden palette matching Snake), animations, CSS.
- Tests: unit tests for logic (spawning, scoring, streaks, timing ramp, stats load/record) and one e2e like `tests/e2e/snake.spec.ts` (card → round → finish → card updates). Logic must take an injectable clock/RNG for deterministic tests.
