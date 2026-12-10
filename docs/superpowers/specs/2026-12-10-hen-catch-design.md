# Hen Catch — design

## Intent
The fourth game on the multi-game board, and the second timed one. It's a gentle catch game that's easy on the head and enjoyable, not a stress-giver. It plugs in like Garden Snake and Gopher Whack, and it's the moment to pull the shared timed-game clock out of Gopher Whack (see CLAUDE.md, "Timed games share one clock style").

## Goals
- Slide a basket to catch eggs dropped by hens on a fence; one relaxed timed round with the shared sun clock and time bonus.
- Friendly finish, best score for the leaderboard, works with touch, mouse and keyboard, phone (both orientations) to desktop, no page scrolling.
- Extract the round clock + time bonus/penalty + sun/float visuals into a shared module that Gopher Whack and Hen Catch both use, with Gopher Whack's behaviour unchanged.

## Non-goals / anti-goals
- No lives, no game-over failure screen, no penalty for missed eggs, no buzzer/red/flash/shake, no numeric countdown.
- No frantic pace: never more than 3 eggs in the air.
- No changes to `src/board/` beyond registering the game; the shared clock lives outside `src/board/`.
- Don't change Gopher Whack's rules or feel while extracting the shared clock.

## Approaches
1. **Extract the shared clock, then build Hen Catch on it (picked).** Follows the CLAUDE.md rule: second timed game triggers extraction; two real users shape the API.
2. Copy Gopher's clock code into Hen Catch. Faster now, but it duplicates logic and the two games would drift apart.
3. A full shared mini-game framework (menus, overlays, finish grace too). Tempting, since both games need them, but it's too big a jump. Only the clock is extracted now, and the rest can be reconsidered with the third timed game.

## Gameplay (agreed)
- **Scene:** 4 hens on a fence along the top, a basket sliding along the bottom over grass.
- **Controls:** on touch, drag or tap anywhere to move the basket there (it glides, not teleports). On desktop, use the mouse or the arrow keys (A/D too).
- **Telegraph:** before a hen drops, she clucks and wiggles, so the player can read which hen is next.
- **Eggs:** a brown egg is +1. A golden egg is +5 and rare. A rotten egg (greenish with stink lines) is −1 when caught, with the score floored at 0, and the basket does a "pee-yew" wobble (no buzzer, no red).
- **Missed eggs** splat softly in the grass, with no penalty.
- **Time:** the shared sun clock. The round is 60 s, every 10 good eggs caught (brown or golden) adds 5 s, every 3 rotten eggs caught takes 5 s off, and the round is capped at 90 s. A penalty that uses up the time ends the round with the normal finish screen.
- **Pace:** drops get more frequent and eggs fall a bit faster over the round. At most 2 eggs are in the air early on and 3 late.
- **Finish:** eggs caught, score and best, a gentle "new best!", and the same finish-button grace period as Gopher Whack so stray taps can't skip it.
- **Pause:** a pause button, Escape/P, blur or a hidden tab. It resumes where it left off.

## Board integration
- `id: 'hen-catch'`, its own card SVG, added to `GAMES` in `catalog.ts` and to the app map in `main.ts`.
- Leaderboard ranks by best score. The card shows best score, rounds played and eggs caught.
- Per-profile storage via `profiles.gameStorage(id)`. Sounds reuse existing farm SFX (never `danger` / `warning` / `game-over`).

## Left to the builder
- Exact drop timing and fall speed curves, golden (~1 in 15) and rotten (~1 in 6) odds, basket width and glide speed, and catch hitbox.
- Rendering: Snake uses canvas and Gopher uses DOM, and either is acceptable. Falling eggs suggest canvas or transformed DOM. Whichever is picked must hit 60 fps on phones.
- Shared clock module name/location and API shape (outside `src/board/`), as long as Gopher Whack's existing tests stay green.
- Tests: unit tests for logic and the shared clock (injectable clock/RNG), e2e like Gopher's (card → round → finish → card; pause; small phone; finish grace).
