# Gopher Whack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Gopher Whack, a gentle 60-second tap game, as the third game on the board.

**Architecture:** Copy Garden Snake's shape in a new `src/gopher/` folder: pure time-based rules in `logic.ts` (the caller passes elapsed milliseconds and an RNG, so there are no timers or `Date` inside), per-profile `stats.ts`, a `GameDescriptor` in `boardEntry.ts`, a DOM/SVG garden in `render.ts` (nine real `<button>` holes, CSS animations, no canvas), and `WhackApp.ts` implementing `BoardGameApp`. The board only gains one entry in `catalog.ts` and one map entry in `main.ts`.

**Tech Stack:** TypeScript, Vite, plain DOM + CSS, vitest (node environment, no DOM) for unit tests, Playwright for e2e.

**Spec:** `docs/superpowers/specs/2026-12-10-gopher-whack-design.md`

## Global Constraints

- Calm game. No lives, no game-over failure screen, no harsh buzzers, no red flashes, no countdown panic. If it feels stressful it is wrong even if it works.
- Time is shown only as a sun crossing the sky. No numeric countdown anywhere, and no "hurry" cue near the end.
- Never use the `danger` haptic or the `warning` / `game-over` SFX for this game.
- Round is 60 s. Grid is 3×3 holes, thumb-sized (at least 56 px on a 320 px wide screen).
- Pace: gopher up time goes smoothly from 1.5 s to 0.9 s; one critter up at a time at the start, at most two by the end.
- Scoring: gopher +1, straw-hat gopher +3, rabbit tap −1 with the score floored at 0, 3 bonks in a row +1. A missed gopher just ducks, with no penalty.
- Time bonus and penalty (Task 6): every 10 gophers bonked in a round (running total, hat gophers count; a miss never resets it) adds 5 s; every 3 rabbits tapped in a round (running total) takes 5 s off. Only rabbit taps count as wrong; empty-hole taps are never penalised. The round never exceeds 90 s in total. If a penalty would leave no time, the round ends gently with the normal finish screen. The "+5s ☀︎" float and the sun's drift are the only cues: no buzzer, red or flash.
- Board id is `gopher-whack`. No changes under `src/board/` except adding the descriptor to `GAMES` in `catalog.ts`; board code stays game-agnostic.
- Works with mouse and touch from phone to desktop; the page must not scroll during play.
- Naming: folder `src/gopher/`, CSS class prefix `whack-`, data attributes `data-whack-*`, root element id `gopher-screen`, test hook `window.__gopherWhack`.
- No new dependencies. Follow Garden Snake (`src/snake/`, `src/styles/snake.css`) for code style; do not extract a shared mini-game framework.
- Do not commit; the user commits. Verify with `npm test`, `npx tsc --noEmit`, `npm run lint`, and for e2e `npx playwright test tests/e2e/<file>`.

Decisions this plan makes where the spec left room (all tasks follow them):

- "3 in a row" counts consecutive bonks. Only tapping a rabbit resets the streak; a missed gopher or a tap on an empty hole does not. After the bonus the streak restarts at 0, so every third bonk pays +1. Hat gophers count as a bonk.
- Only finished rounds are saved. Leaving mid-round (menu, back to games, closing the app) records nothing.
- A tapped rabbit ducks after its wiggle. At most one rabbit is up at a time.
- "New best!" shows only when the score beats the saved best and is above 0.

## Review Focus

1. Fast double tap or two fingers on the same critter: it scores once (Task 1 test).
2. A long frame gap or a returning hidden tab: the round does not leap forward or finish twice; the app pauses and resumes where it left off (Task 1 huge-dt test, Task 5 pause test).
3. Corrupt, partial or negative saved stats: load as zeroes, never throw (Task 2 test).
4. Leaving mid-round: nothing is saved, the card still reads as new, and the next open starts at a fresh menu (Task 5 test).
5. Taps while paused or after the round ended: ignored (Task 1 test for ended, Task 5 test for paused).

---

### Task 1: Round rules (`logic.ts`)

**Files:**
- Create: `src/gopher/logic.ts`
- Test: `tests/unit/gopher.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces (all exported from `src/gopher/logic.ts`; pure, no DOM, no timers, no `Date`):

```ts
export type CritterKind = 'gopher' | 'hat' | 'rabbit';
export interface Critter { hole: number; kind: CritterKind; leftMs: number; totalMs: number }
export interface WhackState {
  elapsedMs: number;      // 0..ROUND_MS
  critters: Critter[];    // currently up, at most one per hole
  spawnInMs: number;      // counts down only while there is room for another critter
  score: number;
  bonked: number;         // gophers bonked, hat gophers included
  streak: number;         // 0..2
  done: boolean;
}
export type WhackEventType = 'spawn' | 'duck' | 'bonk' | 'hat-bonk' | 'rabbit-tap' | 'streak' | 'finish';
export interface WhackEvent { type: WhackEventType; hole: number } // hole is -1 for 'finish'

export const ROUND_MS = 60_000;
export const HOLES = 9;
export const FIRST_SPAWN_MS = 600;
export const UP_START_MS = 1500;
export const UP_END_MS = 900;
export const GAP_START_MS = 700;
export const GAP_END_MS = 350;
export const RABBIT_CHANCE = 1 / 6;
export const HAT_CHANCE = 1 / 15;
export const GOPHER_POINTS = 1;
export const HAT_POINTS = 3;
export const RABBIT_PENALTY = 1;
export const STREAK_LENGTH = 3;
export const STREAK_BONUS = 1;

export function newRound(): WhackState;
export function progress(state: Pick<WhackState, 'elapsedMs'>): number; // 0..1
export function upMs(p: number): number;   // linear 1500 → 900, p clamped to 0..1
export function gapMs(p: number): number;  // linear 700 → 350, p clamped to 0..1
export function maxUp(p: number): 1 | 2;   // 1 while p < 0.5, then 2
export function advance(state: WhackState, dtMs: number, rng?: () => number): WhackEvent[];
export function tap(state: WhackState, hole: number): WhackEvent[];
export function placeCritter(state: WhackState, kind: CritterKind, hole: number): void;
```

Rules for `advance` (in this order; it is meant for frame-sized `dtMs` and spawns at most one critter per call):
1. If `done`, return `[]`.
2. Clamp `dtMs` to `0..ROUND_MS - elapsedMs` and add it to `elapsedMs`.
3. Subtract it from every critter's `leftMs`; remove those at or below 0 with a `duck` event each. Score and streak are untouched.
4. If `elapsedMs >= ROUND_MS`: set `done`, clear `critters` (no duck events), push `finish`, return.
5. If `critters.length < maxUp(progress)`: subtract `dtMs` from `spawnInMs`; at or below 0, spawn one critter, push `spawn`, set `spawnInMs = gapMs(progress)`.

Spawn uses exactly two `rng()` calls: the first picks from free holes in ascending order (`free[min(len - 1, floor(r * len))]`); the second picks the kind (`r < RABBIT_CHANCE` rabbit, else `r < RABBIT_CHANCE + HAT_CHANCE` hat, else gopher). A rolled rabbit becomes a gopher if a rabbit is already up. `leftMs = totalMs = upMs(progress)`.

Rules for `tap`: returns `[]` and changes nothing when `done`, the hole is not an integer in `0..8`, or the hole is empty. Otherwise the critter is removed and:
- gopher: `score += 1`, `bonked += 1`, `streak += 1`, event `bonk`.
- hat: `score += 3`, `bonked += 1`, `streak += 1`, event `hat-bonk`.
- when `streak` reaches 3: `score += 1`, `streak = 0`, extra event `streak` (after the bonk event).
- rabbit: `score = max(0, score - 1)`, `streak = 0`, event `rabbit-tap`.

`placeCritter` replaces whatever is in that hole with a fresh critter of `kind` (`leftMs = totalMs = upMs(progress)`); it is for tests and the app's test hook.

- [ ] **Step 1: Write the failing tests** in `tests/unit/gopher.test.ts` (import from `@/gopher/logic`). Use a helper `seq(...values)` returning an rng that cycles through the values, and a seeded LCG for the full-round test.
  - `starts an empty round`: `newRound()` equals `{ elapsedMs: 0, critters: [], spawnInMs: 600, score: 0, bonked: 0, streak: 0, done: false }`.
  - `pops the first critter after the opening pause`: `advance(s, 599, seq(0, 0.99))` returns `[]`; `advance(s, 1, …)` returns `[{ type: 'spawn', hole: 0 }]`; the critter is a gopher with `leftMs === upMs(progress(s))` (1494 at 600 ms).
  - `rolls rabbits and hat gophers at the agreed odds`: second rng value `0` → rabbit, `0.2` → hat, `0.5` → gopher.
  - `never has two rabbits up`: with a rabbit placed and `elapsedMs` past halfway, a spawn that rolls `0` yields a gopher.
  - `ramps smoothly from 1.5 s to 0.9 s and from one up to two`: `upMs(0) === 1500`, `upMs(0.5) === 1200`, `upMs(1) === 900`, `upMs(-1) === 1500`, `upMs(2) === 900`, non-increasing over `0, 0.1 … 1`; `maxUp(0) === 1`, `maxUp(0.49) === 1`, `maxUp(0.5) === 2`, `maxUp(1) === 2`; `gapMs(0) === 700`, `gapMs(1) === 350`.
  - `lets a missed gopher duck with no penalty`: place a gopher, set `score = 2`, `streak = 2`; `advance(s, 1500, …)` includes `{ type: 'duck', hole }`; score and streak unchanged.
  - `bonks a gopher for a point`: events `[{ type: 'bonk', hole: 4 }]`, score 1, bonked 1, hole empty.
  - `scores a double tap once`: second `tap` on the same hole returns `[]`, score stays 1.
  - `ignores empty holes and bad hole numbers`: taps on an empty hole, `-1`, `9`, `1.5` and `NaN` return `[]`; score and streak unchanged.
  - `pays +1 for three in a row`: scores go 1, 2, 4; third tap returns `bonk` then `streak`; `streak` is back to 0.
  - `counts a straw-hat gopher as 3 and as part of the streak`: event `hat-bonk`, score 3, bonked 1, streak 1.
  - `takes one point for a rabbit, never below zero, and resets the streak`: from score 2 / streak 2 → score 1, streak 0, bonked unchanged, rabbit removed, event `rabbit-tap`; from score 0 → stays 0.
  - `plays a whole round within the pace limits`: step `advance` by 50 ms with the LCG until done; at every step `critters.length <= maxUp(progress(s))`, never above 1 before 30 000 ms, holes unique, at most one rabbit; exactly one `finish` event overall; ends with `elapsedMs === 60000`, `done`, `critters` empty.
  - `survives a huge time jump`: `advance(newRound(), 600_000, …)` returns exactly one `finish`, `elapsedMs === 60000`; later `advance` and `tap` return `[]`.
- [ ] **Step 2:** Run `npm test -- tests/unit/gopher.test.ts`; expect failure (module missing).
- [ ] **Step 3:** Implement `src/gopher/logic.ts` to the interface and rules above.
- [ ] **Step 4:** Run `npm test -- tests/unit/gopher.test.ts`, `npx tsc --noEmit`, `npm run lint`; all pass.

---

### Task 2: Stats, board descriptor and card art

**Files:**
- Create: `src/gopher/stats.ts`, `src/gopher/boardEntry.ts`, `src/gopher/assets/card.svg`
- Test: `tests/unit/gopherStats.test.ts`
- Reference: `src/snake/stats.ts`, `src/snake/boardEntry.ts`, `src/snake/assets/card.svg`, `src/board/games.ts`

**Interfaces:**
- Consumes: `KeyValueStore` and `memoryBoardStorage` from `src/board/storage.ts`; `GameDescriptor` from `src/board/games.ts`.
- Produces:

```ts
// src/gopher/stats.ts
export const WHACK_STATS_KEY = 'gopher-whack-stats';
export interface WhackStats { best: number; roundsPlayed: number; gophersBonked: number }
export function emptyStats(): WhackStats;
export function loadStats(storage: KeyValueStore): WhackStats;
export function recordRound(
  storage: KeyValueStore,
  round: { score: number; bonked: number },
): { stats: WhackStats; newBest: boolean }; // newBest = round.score > previous best

// src/gopher/boardEntry.ts
export const GOPHER_WHACK: GameDescriptor;
```

`GOPHER_WHACK`: `id: 'gopher-whack'`, `title: 'Gopher Whack'`, `tagline: 'Bonk the gophers, spare the rabbits. One easy minute in the garden.'`, `art` = the imported `card.svg`, `statLabels: ['Rounds']`. `standing` returns `null` when `roundsPlayed === 0`, else `{ score: best, stats: [{ label: 'Rounds', value }] }`. `cardStats` returns, in order, `Best score`, `Rounds played`, `Gophers bonked` (values via `toLocaleString()`, zeroes when unplayed).

`card.svg`: `viewBox="0 0 640 360"`, same garden palette as Snake's card (warm sky, hedges, tilled soil); shows a few mounds with a gopher popping out, one in a straw hat, and a rabbit peeking. Friendly faces, nothing menacing. No external fonts or images.

- [ ] **Step 1: Write the failing tests** in `tests/unit/gopherStats.test.ts`:
  - `records finished rounds and feeds the Games home card`: fresh storage → `GOPHER_WHACK.standing(storage)` is `null` and `cardStats` values are `['0', '0', '0']`; `recordRound({ score: 12, bonked: 10 }).newBest` is `true`; `{ score: 7, bonked: 6 }` → `false`; `{ score: 12, bonked: 9 }` → `false` (a tie is not a new best); `loadStats` equals `{ best: 12, roundsPlayed: 3, gophersBonked: 25 }`; `cardStats` values `['12', '3', '25']` with labels `['Best score', 'Rounds played', 'Gophers bonked']`; `standing` equals `{ score: 12, stats: [{ label: 'Rounds', value: '3' }] }`.
  - `counts a zero-score round as played`: after `recordRound({ score: 0, bonked: 0 })`, `newBest` is `false` and `standing(storage)?.score` is `0`.
  - `survives corrupt saves`: storage seeded with `'{nope'`, `'42'`, `'null'`, and `{"best":-5,"roundsPlayed":"x","gophersBonked":2.9}` under `WHACK_STATS_KEY` → the first three load as `emptyStats()`, the last as `{ best: 0, roundsPlayed: 0, gophersBonked: 2 }`; none throw.
  - `describes itself to the board`: `GOPHER_WHACK.id === 'gopher-whack'`, `statLabels` equals `['Rounds']`.
- [ ] **Step 2:** Run `npm test -- tests/unit/gopherStats.test.ts`; expect failure.
- [ ] **Step 3:** Implement `stats.ts` and `boardEntry.ts`; draw `card.svg`.
- [ ] **Step 4:** Run `npm test -- tests/unit/gopherStats.test.ts`, `npx tsc --noEmit`, `npm run lint`; all pass. Open `card.svg` in a browser or image viewer and check it reads well at card size.

---

### Task 3: Garden view (`render.ts`) and garden CSS

**Files:**
- Create: `src/gopher/render.ts`, `src/styles/gopher.css`
- Test: `tests/unit/gopherRender.test.ts`
- Reference: `src/styles/snake.css` (palette variables, fonts, `--ink`, `--wood`, `--parchment`, safe-area variables from `src/styles/game.css`)

**Interfaces:**
- Consumes from Task 1 (`src/gopher/logic.ts`): `WhackState`, `WhackEvent`, `CritterKind`, `HOLES`, `progress(state)`.
- Produces (from `src/gopher/render.ts`):

```ts
/** Inline SVG for one critter; viewBox "0 0 100 100", no ids, so it can repeat nine times. */
export function critterSvg(kind: CritterKind): string;
/** Sun position for round progress 0..1: x is percent across the sky, y is percent above the horizon. */
export function sunPosition(p: number): { x: number; y: number }; // { x: p * 100, y: sin(π·p) * 100 }, p clamped
/** The sky strip and the nine holes, as an HTML string. */
export function gardenMarkup(): string;
export class GardenView {
  constructor(root: HTMLElement);       // root already contains gardenMarkup()
  sync(state: WhackState): void;        // holes and sun follow the state
  play(event: WhackEvent): void;        // one-shot animations
  reset(): void;                        // clear every hole and animation, sun back to the start
}
```

`gardenMarkup()` structure (later tasks and the e2e test rely on these names):

```html
<div class="whack-sky" data-whack-sky><span class="whack-sun" data-whack-sun aria-hidden="true"></span></div>
<div class="whack-grid" data-whack-grid>
  <!-- nine of these, data-whack-hole="0".."8", aria-label "Hole 1".."Hole 9" -->
  <button class="whack-hole" type="button" data-whack-hole="0" aria-label="Hole 1">
    <span class="whack-critter" data-whack-critter aria-hidden="true"></span>
    <span class="whack-mound" aria-hidden="true"></span>
  </button>
</div>
```

`GardenView` behaviour:
- `sync`: a hole with a critter gets class `is-up` and `data-kind="gopher|hat|rabbit"`, and its critter span holds `critterSvg(kind)` (only rewritten when the kind changes). A hole without one loses `is-up` but keeps its art so the duck-down transition shows. The sun gets CSS variables `--sun-x` and `--sun-y` (unitless percent numbers from `sunPosition(progress(state))`) set on the `[data-whack-sky]` element.
- `play`: `bonk` and `hat-bonk` add `is-bonked` to the hole; `rabbit-tap` adds `is-offended`; `streak` drops a short-lived `<span class="whack-pop">+1</span>` into the hole. Each is removed on `animationend` (and by `reset`). Other event types do nothing.

CSS in `src/styles/gopher.css` (this task owns the palette and the garden; Task 4 adds the app shell rules to the same file):
- `.whack-app { … }` holding only custom properties for now, named `--whack-*` (sky, grass, soil, mound, button colours), in the same family as Snake's sunset garden.
- `.whack-sky`: a strip of sky above the grid; `.whack-sun` positioned from `--sun-x` / `--sun-y`; the sky tint may warm gently toward evening. No numbers, no urgency.
- `.whack-grid`: 3×3 CSS grid, square, sized by its container (`aspect-ratio: 1`), gaps that keep each hole at least 56 px on a 320 px wide screen.
- `.whack-hole`: unstyled button, `touch-action: none`, no text selection or tap highlight, visible keyboard focus ring; the critter is clipped by the hole and slides up with a transform transition when `.is-up` (about 140 ms, eased).
- `.is-bonked`: a soft squash and a few stars. `.is-offended`: a small side-to-side wiggle (about 400 ms). `.whack-pop`: floats up and fades. No red, no screen shake, no flashing.
- `@media (prefers-reduced-motion: reduce)`: drop the wiggle, squash and float animations; keep the up/down state change.

- [ ] **Step 1: Write the failing tests** in `tests/unit/gopherRender.test.ts` (node environment, so only the pure functions):
  - `draws each critter as its own inline svg`: for each kind, `critterSvg(kind)` starts with `<svg`, contains `viewBox="0 0 100 100"`, contains no `id=`; the three strings differ.
  - `lays out nine labelled holes and a sun`: `gardenMarkup()` contains exactly nine `data-whack-hole="` occurrences covering `0`–`8`, `aria-label="Hole 9"`, one `data-whack-sun`, and no digits-only timer text (does not match `/\d+:\d+/`).
  - `moves the sun across the sky`: `sunPosition(0)` ≈ `{ x: 0, y: 0 }`, `sunPosition(0.5)` ≈ `{ x: 50, y: 100 }`, `sunPosition(1)` ≈ `{ x: 100, y: 0 }` (use `toBeCloseTo`), inputs `-1` and `2` clamp to the ends.
- [ ] **Step 2:** Run `npm test -- tests/unit/gopherRender.test.ts`; expect failure.
- [ ] **Step 3:** Implement `render.ts` and write `gopher.css`.
- [ ] **Step 4:** Run `npm test -- tests/unit/gopherRender.test.ts`, `npx tsc --noEmit`, `npm run lint`; all pass. (The stylesheet is first loaded in Task 4, which checks it live.)

---

### Task 4: `WhackApp` and board wiring

**Files:**
- Create: `src/gopher/WhackApp.ts`
- Modify: `src/styles/gopher.css` (add app shell rules), `src/board/catalog.ts` (add `GOPHER_WHACK` to the end of `GAMES`), `src/main.ts` (import `./styles/gopher.css`, build the app, add it to the map passed to `AppFlow`)
- Reference: `src/snake/SnakeApp.ts` (structure, `open`/`close`, pause on blur, `publishHooks`), `src/main.ts:66-94`, `src/game/audio/types.ts`

**Interfaces:**
- Consumes:
  - Task 1 (`./logic`): `newRound`, `advance`, `tap`, `placeCritter`, `WhackState`, `WhackEvent`, `CritterKind`.
  - Task 2 (`./stats`, `./boardEntry`): `loadStats(storage)`, `recordRound(storage, { score, bonked })` → `{ stats, newBest }`, `GOPHER_WHACK`; card art at `./assets/card.svg`.
  - Task 3 (`./render`): `gardenMarkup()`, `new GardenView(root)` with `sync(state)`, `play(event)`, `reset()`; hole buttons are `[data-whack-hole="0".."8"]`.
  - Board: `BoardGameApp` (`open()`, `close()`, `onExit(handler)`) from `src/board/games.ts`; `KeyValueStore`; `profiles.gameStorage(id)`; `audio.playSfx(id)` and `audio.haptic(kind)` in `main.ts`.
- Produces:

```ts
export type WhackView = 'menu' | 'playing' | 'paused' | 'done';
export interface WhackSounds { bonk(): void; hatBonk(): void; rabbit(): void; streak(): void; finish(): void }
export interface WhackDeps {
  storage: () => KeyValueStore;   // active player's save, re-read on every use
  sounds: WhackSounds;
  rng?: () => number;             // defaults to Math.random
}
export class WhackApp implements BoardGameApp {
  readonly element: HTMLElement;  // div.whack-app#gopher-screen, appended to root, hidden until open()
  constructor(root: HTMLElement, deps: WhackDeps);
  open(): void; close(): void; onExit(handler: () => void): void;
}
declare global { interface Window { __gopherWhack?: {
  getView(): WhackView;
  getState(): { score: number; bonked: number; streak: number; elapsedMs: number; done: boolean;
                critters: { hole: number; kind: CritterKind }[] };
  spawn(kind: CritterKind, hole: number): void;  // placeCritter on the live round, then sync the view
  advance(ms: number): void;                     // only while 'playing': run the round forward in 100 ms steps through the app's normal event handling
} } }
```

DOM contract (the e2e test in Task 5 uses these): root `#gopher-screen.whack-app` with `data-view` = the current view.
- Menu (`.whack-menu`): `[data-whack-exit]` "◀ GAMES" chip (classes `profile-chip board-back-chip` as Snake), card art, title "GOPHER WHACK", one or two lines of how-to copy (tap gophers, leave the rabbits, straw hats are worth 3), `Best score: <b data-whack-menu-best>`, `[data-whack-play]` "PLAY".
- Play (`.whack-play`): HUD with `[data-whack-pause]` (aria-label "Pause") and `<b data-whack-score>`; `[data-whack-stage]` holding `gardenMarkup()`. No timer text.
- Pause overlay (`.whack-overlay-pause`, `role="dialog"`): "PAUSED", `[data-whack-resume]`, `[data-whack-menu]`.
- Finish overlay (`.whack-overlay-done`, `role="dialog"`): `<p data-whack-new-best hidden>New best!</p>`, a warm title (for example "LOVELY GARDENING!"), `<dd data-whack-done-score>`, the line `Gophers bonked: <b data-whack-done-bonked>`, `Best: <b data-whack-done-best>`, `[data-whack-again]` "PLAY AGAIN", `[data-whack-games]` "BACK TO GAMES".

Behaviour:
- `open()`: unhide, attach `keydown` / `blur` / `visibilitychange` listeners, show the menu with the current profile's best, start the `requestAnimationFrame` loop. `close()`: no-op if hidden; otherwise drop any round in progress without saving, hide, cancel the frame, remove listeners.
- Play: `newRound()`, `view.reset()`, view `playing` straight away (no "ready" step).
- Loop: `dt = min(250, time - lastTime)`; only while `playing`, pass `advance(state, dt, rng)` events to one handler, then `view.sync(state)`.
- Event handler (shared by the loop, taps and the hook): forwards each event to `view.play`; `bonk` → `sounds.bonk()`, `hat-bonk` → `sounds.hatBonk()`, `rabbit-tap` → `sounds.rabbit()`, `streak` → `sounds.streak()`, `finish` → `sounds.finish()` then the finish screen; updates the score text.
- Taps: `pointerdown` on a hole (with `preventDefault`) calls `tap(state, hole)` only while `playing`. A `click` with `event.detail === 0` (keyboard activation) does the same, so pointer taps are not counted twice.
- Pause: the pause button, `Escape` or `KeyP` toggles `playing` ⇄ `paused`; window `blur` and a hidden tab pause. Resuming resets `lastTime` so no time is skipped. Menu from pause drops the round without saving.
- Finish: `recordRound(storage(), { score, bonked })` exactly once per round; fill score, bonked and best (`stats.best`); show `[data-whack-new-best]` only when `newBest && score > 0`; view `done`. `Enter` on the finish screen plays again. "BACK TO GAMES" calls the exit handler.

Wiring in `src/main.ts`:

```ts
const gopher = new WhackApp(shell.root, {
  storage: () => profiles.gameStorage(GOPHER_WHACK.id),
  sounds: {
    bonk: () => { audio.playSfx('collect'); audio.haptic('collect'); },
    hatBonk: () => { audio.playSfx('clean'); audio.haptic('clean'); },
    rabbit: () => audio.playSfx('ui-click'),      // soft cue; never 'danger', 'warning' or 'game-over'
    streak: () => audio.playSfx('spawn'),
    finish: () => audio.playSfx('level-complete'),
  },
});
// …
new Map<string, BoardGameApp>([[GARDEN_SNAKE.id, snake], [GOPHER_WHACK.id, gopher]])
```

CSS added to `src/styles/gopher.css`, mirroring the matching `snake.css` blocks with the `whack-` prefix and the `--whack-*` palette from Task 3: `.whack-app` full-screen layer (`position: absolute; inset: 0; z-index: 21; overflow: hidden`, `[hidden]` → `display: none`), view switching by `data-view` (play section visible for `playing`, `paused` and `done`), parchment card, buttons, menu, HUD, overlays, finish stats, and a short-screen media query. The play section is a column of HUD, sky and grid that fits the viewport from 320×568 up to desktop with safe-area padding, `touch-action: none` on the stage, and no scrolling. You may adjust Task 3's garden rules where they look wrong live.

- [ ] **Step 1:** No unit test here (vitest has no DOM); Task 5 covers this file end to end. Write `WhackApp.ts` to the interface, DOM contract and behaviour above.
- [ ] **Step 2:** Add the shell CSS; register `GOPHER_WHACK` in `catalog.ts`; wire `main.ts`.
- [ ] **Step 3:** Run `npm test`, `npx tsc --noEmit`, `npm run lint`; all pass (existing unit tests still green with three games).
- [ ] **Step 4:** Run `npm run dev` and play one round at a phone-sized and a desktop-sized window: the card appears on the Games home, the sun crosses once in about a minute, holes are comfortable to tap, nothing scrolls, pause and resume work, the finish screen shows score / bonked / best, and nothing feels alarming. Fix what does not.
- [ ] **Step 5:** Run `npx playwright test tests/e2e/snake.spec.ts tests/e2e/navigation.spec.ts tests/e2e/profiles.spec.ts`; still green with the third card.

---

### Task 5: End-to-end test

**Files:**
- Create: `tests/e2e/gopher.spec.ts`
- Reference: `tests/e2e/snake.spec.ts`, `tests/e2e/helpers.ts` (`waitForScreen`)

**Interfaces:**
- Consumes: the DOM contract and `window.__gopherWhack` hook from Task 4; card selector `[data-game-id="gopher-whack"]` with `.game-card-play`, `.game-card-stat`, class `is-new` (from `src/board/ui/GamesHomeView.ts`); `waitForScreen(page, 'games' | 'game-app')`.
- Produces: nothing for other tasks.

The real frame loop keeps running during the test, so every "spawn then tap" must happen inside one `page.evaluate` (call `spawn(kind, hole)`, then dispatch a bubbling, cancelable `PointerEvent('pointerdown')` on `[data-whack-hole="<hole>"]`). Use a small local helper `bonk(page, kind, hole)` for that.

- [ ] **Step 1: Write the tests** (viewport 390×844 unless stated):
  - `Gopher Whack: new card invites, a round scores, finishes gently and updates the card`:
    - Card has class `is-new`, play label `PLAY NOW ▶`, no `.game-card-stat`.
    - Click the card → screen `game-app`, `#gopher-screen` visible, view `menu`. Click `[data-whack-play]` → view `playing`.
    - Bonk three gophers (holes 0, 4, 8): score `4` (3 + streak bonus). Bonk a hat gopher: `7`. Tap a rabbit: `6`. `[data-whack-score]` reads `6`; `getState().bonked` is `4`.
    - Second `pointerdown` on a just-emptied hole (after `spawn` + tap, tap again in the same evaluate) leaves the score unchanged.
    - `advance(60_000)` → view `done`. `[data-whack-done-score]` has text `6`, `[data-whack-done-bonked]` `4`, `[data-whack-done-best]` `6`, `[data-whack-new-best]` visible. The finish overlay text does not match `/game over/i`.
    - Click `[data-whack-again]` → view `playing`, score `0`. `advance(60_000)` → `done` with score `0`, `[data-whack-new-best]` hidden, best still `6`.
    - Click `[data-whack-games]` → screen `games`; the card no longer has `is-new`; its stats contain `6` (first stat), `2` rounds and `4` bonked; play label `PLAY`.
  - `Gopher Whack: pause holds the round, and leaving mid-round saves nothing`:
    - Start a round; `advance(5_000)`; press `Escape` → view `paused`; note `elapsedMs`; wait 400 ms; `elapsedMs` unchanged. A `spawn` + `pointerdown` while paused leaves the score unchanged.
    - Press `Escape` → `playing`; after a short wait `elapsedMs` has grown by less than 2 000 ms (no jump).
    - Click `[data-whack-pause]` → `paused`; click `[data-whack-menu]` → `menu`, `[data-whack-menu-best]` reads `0`; click `[data-whack-exit]` → screen `games`; the card still has `is-new`.
  - `Gopher Whack: fits a small phone without scrolling` (viewport 320×568): start a round; every `[data-whack-hole]` bounding box is at least 56×56 and inside the viewport; `document.documentElement.scrollHeight <= window.innerHeight` and `scrollWidth <= window.innerWidth`; the play section's text has no `\d+:\d+` or seconds countdown.
- [ ] **Step 2:** Run `npx playwright test tests/e2e/gopher.spec.ts`. Where a test fails because of a product bug in `src/gopher/` or `gopher.css`, fix the product code (not the assertion) and say so in your report.
- [ ] **Step 3:** Run the full checks: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npx playwright test`; all pass.

---

### Task 6: Time bonus and penalty

Runs after Task 5. Implements the spec section "Time bonus and penalty (added 2026-12-10, agreed)".

**Files:**
- Modify: `src/gopher/logic.ts`, `src/gopher/render.ts`, `src/gopher/WhackApp.ts`, `src/styles/gopher.css`
- Test: `tests/unit/gopher.test.ts`, `tests/unit/gopherRender.test.ts`, `tests/e2e/gopher.spec.ts`
- Untouched: `src/gopher/stats.ts`, `src/gopher/boardEntry.ts`, `src/main.ts`, everything under `src/board/`

**Decisions:**
- The round length lives in state as `roundMs`, starting at `ROUND_MS` (60 000) and never above `MAX_ROUND_MS` (90 000). `progress` becomes `elapsedMs / roundMs`. Pace (`upMs`, `gapMs`, `maxUp`) and the sun already read `progress`, so a longer round stretches the same ramp and a bonus makes the sun drift back by itself. If a bonus drops `maxUp` from 2 to 1 while two critters are up, they stay; spawning simply waits.
- Counters are running totals for the round: the existing `bonked` (hat gophers included) and a new `rabbitTaps`. Nothing resets them mid-round. Empty-hole taps touch neither.
- Bonus: when a bonk makes `bonked` a multiple of 10, `roundMs = min(MAX_ROUND_MS, roundMs + 5000)`. A `time-bonus` event is emitted only if `roundMs` actually grew (none at the 90 s cap).
- Penalty: when a rabbit tap makes `rabbitTaps` a multiple of 3, `roundMs = max(elapsedMs, roundMs - 5000)` and a `time-penalty` event is emitted. If that leaves `roundMs <= elapsedMs`, the round ends there and then: `done = true`, critters cleared, a normal `finish` event from `tap`. The app shows the usual finish screen and saves the round as finished.
- Invariant kept: a finished round always has `elapsedMs === roundMs`, exactly one `finish` event, and a huge `dtMs` still clamps to the time left.
- View: `time-bonus` floats a small "+5s ☀︎" up inside the sky strip; both events let the sun glide to its new place over about 600 ms instead of jumping. The penalty shows nothing else: no text, no red, no flash, no shake.
- Sounds: none added. The bonk and rabbit taps that trigger these already play their soft cues; `WhackSounds` and `src/main.ts` do not change.
- Menu copy gains one sentence so the rule is discoverable.

**Interfaces:**
- Consumes (as implemented): `tap`, `advance`, `placeCritter`, `progress`, `WhackState`, `WhackEvent` in `src/gopher/logic.ts`; `GardenView` (`play`, `sync`, `reset`, private `track`, the `[data-whack-sky]` element in `this.sky`) in `src/gopher/render.ts`; `WhackApp.handle`, `tapHole` and `publishHooks` in `src/gopher/WhackApp.ts`; the `bonk(page, kind, hole)` helper in `tests/e2e/gopher.spec.ts`.
- Produces:

```ts
// src/gopher/logic.ts — additions and changes
export const MAX_ROUND_MS = 90_000;
export const TIME_STEP_MS = 5_000;
export const TIME_BONUS_EVERY = 10;   // gophers bonked
export const TIME_PENALTY_EVERY = 3;  // rabbits tapped
export interface WhackState { /* existing fields, plus: */ roundMs: number; rabbitTaps: number }
export type WhackEventType = /* existing */ | 'time-bonus' | 'time-penalty'; // hole = the tapped hole
export function progress(state: Pick<WhackState, 'elapsedMs' | 'roundMs'>): number;
// newRound(): roundMs = ROUND_MS, rabbitTaps = 0
// advance(): every use of ROUND_MS becomes state.roundMs
// tap() event order: bonk | hat-bonk, [streak], [time-bonus]
//                    rabbit-tap, [time-penalty], [finish (hole -1)]

// src/gopher/render.ts — addition
export const TIME_BONUS_LABEL = '+5s ☀︎';
// GardenView.play: 'time-bonus' → <span class="whack-time-pop" aria-hidden="true">+5s ☀︎</span> appended
//   to the sky, removed on animationend (via track); 'time-bonus' and 'time-penalty' both add class
//   `is-drifting` to the sky, removed by track's timer. These two must be handled before the existing
//   `if (!hole) return` guard is allowed to matter. reset() clears both (track already does).

// src/gopher/WhackApp.ts — window.__gopherWhack.getState() also returns
//   roundMs: number; rabbitTaps: number
```

`WhackApp` changes: `tapHole` calls `this.garden.sync(this.state)` after `handle(...)` so a round ended by a tap leaves a tidy garden and the sun moves at once; the hook's `getState` and its type gain `roundMs` and `rabbitTaps`; the menu copy becomes `Tap the gophers as they pop up and leave the rabbits be. A <b>straw hat</b> is worth 3! Every 10 gophers earns a little extra daylight; every 3 rabbits lets a little slip away.` `handle` needs no new branch (the events reach `garden.play`, and `finish` is already handled from any source).

CSS added to `src/styles/gopher.css`:
- `.whack-sky.is-drifting .whack-sun { transition: left 600ms ease-in-out, bottom 600ms ease-in-out; }`
- `.whack-time-pop`: absolutely placed near the top centre of the sky, same font and straw colours as `.whack-pop`, small (about `clamp(14px, 4.5vw, 20px)`), `pointer-events: none`, floats up and fades over about 900 ms. No red tones.
- In the existing `prefers-reduced-motion` block: no drift transition and no float animation for `.whack-time-pop` (it shows still until the fallback timer removes it).

- [ ] **Step 1: Update and add unit tests.**
  - Existing assertion that changes (the only one): in `tests/unit/gopher.test.ts`, `starts an empty round` now expects `{ elapsedMs: 0, roundMs: 60_000, critters: [], spawnInMs: 600, score: 0, bonked: 0, rabbitTaps: 0, streak: 0, done: false }`. Every other existing test stays as written and must still pass.
  - New `describe('time bonus and penalty')` in `tests/unit/gopher.test.ts`, with a helper `hit(s, kind, hole = 0)` that calls `placeCritter` then returns `tap(s, hole)`:
    - `adds 5 s for every 10 gophers bonked`: after 9 gopher hits `roundMs === 60_000` and no event of type `time-bonus` was seen; the 10th hit returns exactly `[{ type: 'bonk', hole: 0 }, { type: 'time-bonus', hole: 0 }]` and `roundMs === 65_000`; after 20 hits `roundMs === 70_000`.
    - `counts hat gophers toward the bonus`: 9 gophers then a hat → last events end with `time-bonus`, `roundMs === 65_000`.
    - `keeps the gopher count through misses and rabbits`: 5 gopher hits, place a gopher and `advance(s, 1500, …)` so it ducks, one rabbit hit, 5 more gopher hits → `bonked === 10`, `roundMs === 65_000`.
    - `never stretches the round past 90 s`: 60 gopher hits → `roundMs === 90_000`; 10 more → still `90_000` and none of those ten returned a `time-bonus` event.
    - `takes 5 s off for every 3 rabbits tapped`: two rabbit hits → `roundMs === 60_000`, `rabbitTaps === 2`; the third returns exactly `[{ type: 'rabbit-tap', hole: 0 }, { type: 'time-penalty', hole: 0 }]`, `roundMs === 55_000`, `done === false`; after six, `roundMs === 50_000`.
    - `never penalises empty-hole taps`: ten `tap(s, 0)` on an empty garden → `rabbitTaps === 0`, `roundMs === 60_000`, all return `[]`.
    - `ends the round gently when a penalty leaves no time`: set `elapsedMs = 57_000`, `rabbitTaps = 2`, place a gopher in hole 1, then a rabbit hit on hole 0 returns exactly `[{ type: 'rabbit-tap', hole: 0 }, { type: 'time-penalty', hole: 0 }, { type: 'finish', hole: -1 }]`; `done === true`, `critters` empty, `roundMs === 57_000`, `elapsedMs === 57_000`; later `advance` and `tap` return `[]`. Same outcome with `elapsedMs = 55_000` exactly (`roundMs === 55_000`).
    - `ties progress and pace to the stretched round`: `progress({ elapsedMs: 30_000, roundMs: 60_000 }) === 0.5`; `progress({ elapsedMs: 30_000, roundMs: 90_000 })` is close to `1 / 3` and `maxUp` of it is `1`; `progress({ elapsedMs: 95_000, roundMs: 90_000 }) === 1`.
    - `plays a stretched round to its own end`: `newRound()` with `roundMs = 90_000`, stepped by 50 ms with the LCG: no `finish` while `elapsedMs < 90_000`, exactly one `finish` overall, ends with `elapsedMs === 90_000`.
    - `survives a huge time jump on a changed round`: with `roundMs = 65_000`, `advance(s, 600_000, …)` returns exactly one `finish` and `elapsedMs === 65_000`; with `roundMs = 55_000` likewise `55_000`.
  - In `tests/unit/gopherRender.test.ts`: `labels the time bonus without a countdown`: `TIME_BONUS_LABEL === '+5s ☀︎'`; `gardenMarkup()` does not contain `whack-time-pop` (the float only exists while it plays).
- [ ] **Step 2:** Run `npm test -- tests/unit/gopher.test.ts tests/unit/gopherRender.test.ts`; the new tests and the changed `starts an empty round` fail.
- [ ] **Step 3:** Implement the `logic.ts` changes; run the two unit files again until green.
- [ ] **Step 4:** Implement the `render.ts`, `gopher.css` and `WhackApp.ts` changes. Run `npm test`, `npx tsc --noEmit`, `npm run lint`; all pass.
- [ ] **Step 5: Add one e2e scenario** to `tests/e2e/gopher.spec.ts`, reusing its `bonk` helper (spawn and `pointerdown` inside one `page.evaluate`); the existing scenarios are not edited (they bonk 4 gophers and tap 1 rabbit, so they never reach a bonus or penalty):
  - `Gopher Whack: ten gophers earn daylight, three rabbits give some back` (viewport 390×844):
    - Start a round. In one `page.evaluate`, bonk 10 gophers on hole 4 and return `document.querySelector('.whack-time-pop')?.textContent` together with `getState()`: the text is `+5s ☀︎`, `roundMs` is `65000`, `bonked` is `10`, `score` is `13`.
    - Tap 3 rabbits: `roundMs` is `60000`, `rabbitTaps` is `3`, `score` is `10`, view still `playing`.
    - `advance(57_000)`: view still `playing`, `elapsedMs` at least `57000` and below `60000`.
    - Tap 3 more rabbits: view becomes `done`; `getState()` has `done === true` and `roundMs === elapsedMs`; `[data-whack-done-score]` reads `7`, `[data-whack-done-bonked]` reads `10`; the finish overlay text does not match `/game over/i`.
- [ ] **Step 6:** Run `npx playwright test tests/e2e/gopher.spec.ts`; all scenarios pass. Fix product code, not assertions, if one fails.
- [ ] **Step 7:** Run `npm run dev` and check by eye: on the 10th gopher the "+5s ☀︎" floats and the sun eases back; on the 3rd rabbit the sun eases forward with nothing alarming. Then run the full checks: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npx playwright test`.
