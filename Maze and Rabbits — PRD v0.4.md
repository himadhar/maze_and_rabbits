# Maze and Rabbits — PRD v0.4
## Levels 1–10, Responsive Layout, Difficulty Curve, Scoring, Mobile UX, and Follow-up Gameplay Fixes

v0.4 adds a follow-up gameplay topic on top of v0.3:

- **Multiple rabbits:** 2 or 3 rabbits can be on the maze at once, chosen at random, instead of only 1 at a time.
- **Longer visibility:** rabbits currently hide too quickly; they stay visible a bit longer before hiding.
- **Corridor dash:** Shift + arrow, or 3 quick taps on the same arrow, sends the player to the end of the open path in that direction.

See **§63 Follow-up Gameplay Fixes** for the full rules.

## 1. Product Goal

**Maze and Rabbits** is a browser-based 2D arcade maze game designed for desktop, tablet, and mobile browsers.

The player moves through a maze, finds rabbits, cleans rabbits with one black ear, collects safe rabbits, and avoids rabbits with two black ears.

The core loop is:

**Navigate → identify → decide → clean if needed → collect → repeat**

The game should remain easy to understand, visually charming, and increasingly challenging as levels progress.

---

# 2. Supported Platforms

The MVP should support:

- Desktop browsers
- Laptop browsers
- Tablets
- Mobile phones
- Portrait orientation
- Landscape orientation

Primary browsers:

- Chrome
- Safari
- Firefox
- Edge

Mobile browser support should prioritize:

- iOS Safari
- Android Chrome

The game should not require installation.

---

# 3. Responsive Design Principle

The maze is the primary gameplay surface.

The following rule should remain true across devices:

> **The entire maze should remain visible whenever reasonably possible.**

The maze should not be cropped or require scrolling during gameplay.

The maze should remain square.

UI elements should adapt around the maze instead of shrinking gameplay controls to unusable sizes.

---

# 4. Responsive Layout Zones

The gameplay screen is divided into three logical zones:

```text
┌──────────────────────┐
│        HUD           │
├──────────────────────┤
│                      │
│        MAZE          │
│                      │
├──────────────────────┤
│    TOUCH CONTROLS    │
└──────────────────────┘
```

Desktop may place some HUD elements around the maze.

Mobile portrait should use the vertical arrangement above.

---

# 5. Desktop Layout

Recommended for:

**Viewport width ≥ 1024 px**

Example:

```text
┌──────────────────────────────────────────┐
│ Level 4      🧺 6/10       Score 1850    │
│                                          │
│             ┌──────────────┐             │
│             │              │             │
│             │     MAZE     │             │
│             │              │             │
│             └──────────────┘             │
│                                          │
│                [ CLEAN ]                 │
└──────────────────────────────────────────┘
```

Keyboard is the primary control method.

Arrow keys and WASD move the player. **Shift + arrow** (or Shift + WASD) dashes to the end of the open path in that direction. Three quick taps on the same arrow do the same. See §63.3.

Touch controls may be hidden unless touch input is detected.

---

# 6. Tablet Layout

Recommended range:

**768–1023 px**

The maze should remain large and centered.

Touch controls become visible when touch capability is detected.

Example:

```text
┌───────────────────────────────┐
│ LV 4     🧺 6/10     1850     │
├───────────────────────────────┤
│                               │
│            MAZE               │
│                               │
├───────────────────────────────┤
│       ▲             CLEAN     │
│     ◀ ▼ ▶                     │
└───────────────────────────────┘
```

---

# 7. Mobile Portrait Layout

Recommended target:

**Viewport width < 768 px**

Portrait is a first-class layout.

Example:

```text
┌───────────────────────┐
│ LV 3   🧺 4/7   1250  │
├───────────────────────┤
│                       │
│                       │
│         MAZE          │
│                       │
│                       │
├───────────────────────┤
│       ▲               │
│     ◀ ▼ ▶    CLEAN    │
└───────────────────────┘
```

The player must never need to scroll the webpage during active gameplay.

The surrounding page should lock browser scrolling while the game is active.

---

# 8. Mobile Maze Size

Maze width should be calculated using available screen dimensions.

Conceptually:

```text
mazeSize =
min(
  availableViewportWidth,
  availableViewportHeightAfterHUDAndControls
)
```

Recommended minimum outer margin:

**8–12 px**

Example on a 390 px-wide phone:

```text
Viewport width: 390 px

Margins:
12 + 12

Maximum maze:
366 px
```

The logical maze remains 15 × 15.

Rendering scales down proportionally.

---

# 9. Logical vs Visual Coordinates

Gameplay physics must not depend directly on CSS pixel size.

The game should use a fixed logical coordinate system.

Example:

```text
Logical game:
720 × 720

Visual rendering:
366 × 366
or
720 × 720
or
850 × 850
```

All gameplay rules operate in logical coordinates.

The rendering layer scales the game.

This prevents movement speed, collision radius, and rabbit behavior from changing based on device size.

---

# 10. Mobile Touch Controls

Mobile controls must provide:

- Up
- Down
- Left
- Right
- Clean

Recommended layout:

```text
       ▲

    ◀  ▼  ▶          CLEAN
```

Directional buttons should support:

**touch-and-hold**

Holding a directional button should behave exactly like holding a keyboard arrow key.

Three quick taps on the same directional button should trigger a corridor dash: the player moves to the last open tile in that direction. See §63.3.

---

# 11. Touch Target Sizes

Minimum interactive size:

**44 × 44 CSS px**

Preferred game controls:

**52–64 px**

The CLEAN button should be larger.

Recommended:

**72–88 px wide**

or circular equivalent.

The button should use the strong red visual treatment established in the game artwork.

---

# 12. Multi-Touch Behavior

The game should support:

1. Player holds a movement direction.
2. Player presses CLEAN with another finger.

Example:

```text
Thumb 1:
→ held

Thumb 2:
CLEAN
```

Cleaning should temporarily stop player movement while the animation plays.

Once cleaning completes, movement may resume if the direction remains held.

---

# 13. Haptic Feedback

Where supported, optional vibration feedback may be used.

Examples:

Rabbit collected:

**very short tap**

Rabbit cleaned:

**short tap**

Danger collision:

**stronger short vibration**

Haptics should be optional and never required for gameplay.

---

# 14. Mobile Browser Safe Areas

On devices with notches or home indicators, UI should respect:

```css
env(safe-area-inset-top)
env(safe-area-inset-bottom)
env(safe-area-inset-left)
env(safe-area-inset-right)
```

Controls must never overlap the iOS home indicator.

---

# 15. Orientation Behavior

Both orientations are supported.

### Portrait

Preferred mobile layout.

Maze centered between HUD and controls.

### Landscape

Controls may move to the sides.

Example:

```text
┌───────────────────────────────────┐
│        │                 │        │
│   ▲    │                 │ CLEAN  │
│ ◀ ▼ ▶  │      MAZE       │        │
│        │                 │        │
└───────────────────────────────────┘
```

The game must dynamically recompute scale when orientation changes.

---

# 16. Resize Behavior

When the browser window changes size:

1. Pause gameplay briefly if necessary.
2. Recalculate available area.
3. Resize rendering surface.
4. Preserve player position.
5. Preserve rabbit state.
6. Preserve timers.
7. Resume.

No gameplay state should reset because of resize.

---

# 17. Level Progression Overview

Initial release contains:

**10 levels**

Difficulty increases through:

- movement speed
- rabbit visibility duration
- rabbit spawn delay
- number of rabbits required
- dangerous-rabbit probability
- simultaneous rabbits (2 or 3 active at once)

Difficulty should increase predictably rather than randomly, except for the per-wave roll of 2 vs 3 active rabbits.

---

# 18. Level Difficulty Table

| Level | Required | Player Speed | Visible Time | Spawn Delay | Active | Normal | Dirty | Danger |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 5 | 120 | 6.2s | 1.0s | 2–3 | 70% | 30% | 0% |
| 2 | 7 | 135 | 5.7s | 1.0s | 2–3 | 65% | 30% | 5% |
| 3 | 8 | 145 | 5.4s | 0.9s | 2–3 | 60% | 30% | 10% |
| 4 | 10 | 155 | 5.2s | 0.9s | 2–3 | 58% | 30% | 12% |
| 5 | 10 | 165 | 5.0s | 0.8s | 2–3 | 55% | 30% | 15% |
| 6 | 12 | 175 | 4.8s | 0.8s | 2–3 | 52% | 30% | 18% |
| 7 | 12 | 185 | 4.6s | 0.7s | 2–3 | 50% | 30% | 20% |
| 8 | 14 | 195 | 4.4s | 0.7s | 2–3 | 48% | 30% | 22% |
| 9 | 15 | 205 | 4.2s | 0.6s | 2–3 | 47% | 30% | 23% |
| 10 | 15 | 215 | 4.0s | 0.6s | 2–3 | 45% | 30% | 25% |

Visible times are about **+1.2 seconds** vs v0.3 so rabbits do not hide as quickly.

**Active** means 2 or 3 rabbits on the maze at once. The count is rolled at random each wave. See §63.1.

All values should remain configurable.

---

# 19. Speed Cap

Player speed should initially cap around:

**215–225 logical px/sec**

We should not keep increasing movement indefinitely.

After that point, difficulty should come from:

- shorter rabbit visibility
- maze design
- dangerous-rabbit placement
- multiple active rabbits
- scoring pressure

This prevents the game from becoming physically uncontrollable.

---

# 20. Rabbit Visibility Warning

During the final approximately:

**0.75 seconds**

before hiding, the rabbit should visually indicate urgency.

Possible animation:

- small bounce
- slight transparency pulse
- grass particles

Do not use an aggressive flashing effect.

---

# 21. Two-Black-Ear Rabbit Behavior

Danger rabbits begin in Level 2.

A danger rabbit:

- can spawn at normal rabbit spawn points
- remains visible for the normal level duration
- cannot be cleaned
- cannot be collected safely
- causes immediate Game Over on collision

The player must take another route or wait for the rabbit to disappear.

---

# 22. Danger Rabbit Readability

Danger rabbits must look dramatically different.

Required visual cues:

- both ears black
- subtle warning animation
- distinct facial expression
- optional red danger marker above rabbit

The player must be able to recognize danger even on a small mobile screen.

Color alone must not communicate danger.

The ear silhouette must remain readable.

---

# 23. Danger Rabbit Collision

When collision occurs:

```text
Player touches danger rabbit
        ↓
Freeze gameplay
        ↓
Danger reaction animation
        ↓
Failure sound
        ↓
Game Over screen
```

Collision should trigger only once.

---

# 24. Danger Rabbit Game Over Screen

Display:

```text
GAME OVER

You caught a rabbit
with two black ears!

Level: 6
Rabbits rescued: 8 / 12
Score: 4,850

[ RETRY ]
[ HOME ]
```

Retry restarts the current level.

The player does not return to Level 1.

---

# 25. Simultaneous Rabbits

v0.4 makes simultaneous rabbits a required follow-up, not an optional later balance pass.

At all levels 1–10:

**2 or 3 rabbits are active at once**, chosen at random per wave.

Never only 1 rabbit on the maze once the first wave has spawned, except when fewer collectible rabbits remain than the rolled count (see §63.1).

Each active rabbit:

- uses its own visibility timer
- occupies a distinct spawn node
- still follows spawn-fairness rules against the player and against other rabbits

Danger rabbits may occupy one of the active slots.

---

# 26. Rabbit Spawn Fairness

A rabbit must not spawn:

- underneath the player
- immediately beside the player
- inside walls
- on inaccessible tiles
- directly inside another rabbit
- repeatedly at the same spawn node
- in a position where the player has effectively no decision time

Danger rabbits require additional fairness.

A danger rabbit should not appear directly in front of a rapidly moving player when collision is unavoidable.

Recommended minimum danger spawn distance:

**5 maze tiles**

---

# 27. Maze Progression

Use handcrafted maze groups.

Recommended:

### World 1 — Sunny Meadow

Levels:

**1–3**

Style:

- green hedges
- flowers
- wood fences
- bright daylight

Maze complexity:

low

---

### World 2 — Autumn Forest

Levels:

**4–6**

Style:

- orange leaves
- darker hedges
- pumpkins
- tree stumps
- warm sunset lighting

Maze complexity:

medium

---

### World 3 — Winter Garden

Levels:

**7–9**

Style:

- snow-covered hedges
- frozen flowers
- snow particles
- winter trees

Maze complexity:

medium-high

---

### Level 10 — Celebration Garden

Special mixed environment.

Combines:

- flowers
- lanterns
- seasonal decorations
- slightly more elaborate maze

Level 10 should feel visually special.

---

# 28. Maze Reuse Strategy

We do not need ten completely unique mazes initially.

Recommended asset-efficient approach:

```text
Maze A
Levels 1–2

Maze B
Level 3

Maze C
Levels 4–5

Maze D
Level 6

Maze E
Levels 7–8

Maze F
Levels 9–10
```

Six handcrafted maze layouts are enough for the first ten levels.

Themes and decorative props can make reused structural concepts feel fresh.

---

# 29. Maze Difficulty Principles

Difficulty should increase through:

- more intersections
- longer alternate paths
- fewer direct routes
- increased route decisions

Avoid:

- huge dead ends
- visually confusing hedge patterns
- paths narrower than one player corridor
- sections difficult to read on mobile

The player should lose because of decisions or speed, not because the maze is visually unclear.

---

# 30. Scoring System

Base scoring:

| Event | Score |
|---|---:|
| Normal rabbit | +100 |
| Dirty rabbit cleaned and collected | +200 |
| Level completion | +500 |
| Fast rescue bonus | +50 |
| Perfect level bonus | +250 |

---

# 31. Fast Rescue Bonus

A rabbit earns:

**+50**

if collected within roughly:

**50% of its visible duration**

Example:

Rabbit visible for 4 seconds.

Collected within first 2 seconds:

```text
Normal rabbit      +100
Fast rescue         +50
```

Total:

**150**

---

# 32. Perfect Level Bonus

Award:

**+250**

when the player finishes a level without allowing any safe rabbit to hide.

Danger rabbits disappearing do not count as missed rabbits.

---

# 33. Score Display

During gameplay:

```text
SCORE
2,450
```

Score animations should be subtle.

Example:

```text
+200
```

briefly appears near collected rabbit.

---

# 34. High Scores

Store locally for MVP.

Track:

- highest overall score
- highest score per level
- fastest completion time per level
- highest unlocked level

Use browser local storage.

Example:

```text
highScore = 18450

levelBest[4] = {
  score: 2200,
  timeMs: 71000
}
```

Cloud accounts and leaderboards are outside MVP scope.

---

# 35. Progression Persistence

Store:

```text
tutorialCompleted
highestUnlockedLevel
highScore
levelScores
levelTimes
settings
```

Returning users should continue from their highest unlocked level.

---

# 36. Level Unlocking

Level 1:

Unlocked by default.

Completing Level 1:

Unlocks Level 2.

Continue sequentially.

The level-select UI displays locked levels clearly.

Example:

```text
1   2   3
4   🔒  🔒
🔒  🔒  🔒
```

---

# 37. Home Screen

Main screen:

```text
MAZE AND RABBITS

[ PLAY ]

[ LEVELS ]

[ HOW TO PLAY ]

[ SETTINGS ]
```

If progression exists:

PLAY should launch the highest unlocked unfinished level.

---

# 38. Mobile Home Screen

Portrait layout should prioritize thumb-friendly buttons.

Buttons should be vertically stacked.

Example:

```text
MAZE
AND
RABBITS

[ PLAY ]

[ LEVELS ]

[ HOW TO PLAY ]

[ SETTINGS ]
```

No tiny horizontal menu items.

---

# 39. Level Intro Screen

Display:

```text
LEVEL 6

Rescue 12 rabbits

⚠ Watch out!
Danger rabbits are appearing more often.

[ START ]
```

Messages should be short enough to read comfortably on mobile.

---

# 40. Mobile HUD

Mobile portrait HUD should remain compact.

Recommended:

```text
LV 6      🧺 7/12      4850
```

Pause button may sit in a small corner icon.

Do not consume excessive vertical space.

Target HUD height:

approximately **44–56 CSS px**

---

# 41. Mobile Controls Placement

Controls should remain reachable with both thumbs.

Preferred:

```text
LEFT THUMB              RIGHT THUMB

       ▲
     ◀ ▼ ▶                 CLEAN
```

The directional pad should sit toward bottom-left.

CLEAN sits bottom-right.

This arrangement is preferable to centering all controls.

---

# 42. One-Handed Alternative

A future accessibility option may allow:

```text
Directional pad
centered

CLEAN
above or below
```

Not required for MVP.

---

# 43. Touch Visual Feedback

When a control is pressed:

- button depresses slightly
- background changes
- optional subtle glow
- direction remains visually active while held

This helps users know that continuous movement is being registered.

---

# 44. Prevent Browser Gestures

During active gameplay, the game container should prevent:

- page scrolling
- pull-to-refresh gestures where possible
- accidental text selection
- long-press context behavior on controls

Outside the game screen, normal browser behavior should return.

---

# 45. Mobile Performance Target

Target:

**60 FPS**

Minimum acceptable:

**30 FPS**

Avoid excessive:

- particle counts
- huge transparent textures
- large uncompressed sprites
- expensive filters
- continuous DOM layout recalculation

Gameplay should primarily render inside the game canvas.

---

# 46. Asset Resolution Strategy

Game assets should support high-density screens.

Recommended approach:

Create assets at approximately:

**2× intended logical size**

Then downscale through the renderer.

This keeps sprites sharp on Retina/high-DPI devices.

---

# 47. Sprite Readability on Mobile

At minimum supported maze size:

- player must remain clearly visible
- black ears must remain distinguishable
- rabbit type must be recognizable without zooming
- spawn animation must remain noticeable
- maze walls must have strong boundaries

Do not rely on very small texture details.

---

# 48. Accessibility

Initial accessibility requirements:

- keyboard support
- touch support
- WASD support
- Shift + direction corridor dash
- triple-tap direction corridor dash on keyboard and touch
- clear visual contrast
- danger communicated through shape, not color alone
- sound effects not required to play
- music toggle
- sound-effects toggle
- reduced-motion option considered

Future:

- remappable controls
- high-contrast mode
- alternate rabbit markers

---

# 49. Pause Rules

Pause when:

- player presses ESC
- player taps pause
- browser tab loses visibility
- app loses focus
- device orientation changes during active gameplay if resize cannot be instantaneous

Pause freezes:

- movement
- rabbit timers
- level timer
- animations
- spawn timers

---

# 50. Settings

MVP settings:

```text
Music         ON / OFF

Sound Effects ON / OFF

Haptics       ON / OFF

Show Touch Controls
              AUTO / ON / OFF
```

Optional later:

```text
Reduced Motion
Control Layout
```

---

# 51. Level Configuration Architecture

Every level should be driven by configuration.

Conceptually:

```ts
interface LevelConfig {
  level: number;
  world: string;
  mazeId: string;

  playerSpeed: number;

  rabbitsRequired: number;

  rabbitVisibleMs: number;
  spawnDelayMs: number;

  normalProbability: number;
  dirtyProbability: number;
  dangerProbability: number;

  minActiveRabbits: number; // 2
  maxActiveRabbits: number; // 3
}
```

This ensures balancing does not require rewriting gameplay logic.

---

# 52. Responsive Configuration

Rendering should also be driven by calculated layout data.

Conceptually:

```ts
interface LayoutMetrics {
  viewportWidth: number;
  viewportHeight: number;

  orientation: "portrait" | "landscape";

  mazeSize: number;

  hudHeight: number;
  controlsHeight: number;

  scale: number;
}
```

Gameplay state should remain independent of layout state.

---

# 53. Suggested Scene Architecture

```text
BootScene
   ↓
PreloadScene
   ↓
HomeScene
   ↓
TutorialScene
   ↓
LevelSelectScene
   ↓
GameScene
   ↓
LevelCompleteScene
      or
GameOverScene
```

Overlay scenes/components:

```text
PauseOverlay
SettingsOverlay
```

---

# 54. Suggested System Architecture

```text
Game
├── PlayerController
├── InputManager          (hold, Shift-dash, triple-tap dash)
├── MazeManager
├── RabbitManager         (2–3 concurrent rabbits)
├── SpawnManager
├── CollisionManager
├── CleaningSystem
├── LevelManager
├── ScoreManager
├── ProgressManager
├── AudioManager
└── ResponsiveLayoutManager
```

The `ResponsiveLayoutManager` should not own gameplay logic.

Its responsibility is:

- canvas sizing
- scale calculation
- HUD positioning
- touch-control positioning
- orientation handling

---

# 55. MVP Asset Inventory

## Character

- Player idle sprite
- Player walk sprites
- Player clean animation
- Player celebration
- Player game-over reaction

## Rabbits

- Normal rabbit
- One-black-ear rabbit
- Cleaned rabbit
- Two-black-ear rabbit
- Rabbit hop
- Rabbit spawn
- Rabbit hide
- Rabbit collect

## Items

- Basket
- Towel
- CLEAN button

## UI

- Game logo
- Play
- Levels
- Settings
- Retry
- Next
- Home
- Pause
- Direction arrows
- Score icon
- Rabbit counter
- Locked-level icon

## Maze

- Hedge straight
- Hedge corner
- Hedge T-junction
- Hedge intersection
- Hedge end
- Dirt path
- Grass
- snow hedge
- autumn hedge

## Decoration

- Flowers
- rocks
- mushrooms
- trees
- leaves
- snow
- fences
- signposts

## Effects

- Spawn particles
- clean sparkle
- collect sparkle
- danger reaction
- level-complete particles

## Audio

- Background music
- footsteps
- rabbit spawn
- rabbit collect
- towel swipe
- successful clean
- warning
- game over
- level complete
- UI click

---

# 56. Responsive Acceptance Criteria

The responsive implementation is complete when:

- Game works at 320 px CSS viewport width.
- Maze remains square.
- Maze is never horizontally clipped.
- Gameplay does not require page scrolling.
- Mobile portrait layout remains usable.
- Landscape layout recalculates automatically.
- Touch controls remain at least 44 × 44 px.
- Direction buttons support press-and-hold.
- Three quick taps on the same direction trigger a corridor dash.
- Shift + arrow / Shift + WASD trigger a corridor dash on keyboard.
- Multi-touch CLEAN interaction works.
- Device rotation does not restart the level.
- Browser resize does not reset game state.
- HUD remains readable on small screens.
- iOS safe areas are respected.
- Touch controls do not overlap the maze.
- Player and rabbit sprites remain visually distinguishable.
- Black-ear states remain recognizable at minimum supported size.

---

# 57. Levels 1–10 Acceptance Criteria

Progression is complete when:

- Level settings load from configuration.
- Completing a level unlocks the next level.
- Difficulty increases according to configured values.
- 2 or 3 rabbits can be active at once, chosen at random per wave.
- Rabbit visibility matches the v0.4 longer durations.
- Danger rabbits begin in Level 2.
- Danger rabbit collision causes Game Over.
- Retry restarts the current level.
- Each world applies its correct visual theme.
- Scores persist locally.
- Best score persists locally.
- Best completion time persists locally.
- Highest unlocked level persists locally.
- Level 10 has a distinct completion celebration.

---

# 58. Final Level Completion

Completing Level 10 should display a special screen:

```text
YOU DID IT!

All the rabbits are safe!

Rabbits rescued: 108
Final Score: 18,450
Best Time: ...

[ PLAY AGAIN ]

[ LEVEL SELECT ]

[ HOME ]
```

Include:

- larger celebration animation
- multiple rabbits
- confetti or flowers
- special music sting

---

# 59. Out of Scope for Initial MVP

Do not include initially:

- multiplayer
- online leaderboards
- user accounts
- cloud saves
- procedural maze generation
- paid items
- character customization
- power-ups
- enemy AI
- multiplayer races
- daily challenges
- achievements

These can be considered after the core game proves enjoyable.

---

# 60. Recommended Greenfield Delivery Plan

## M0 — Project Foundation

Build:

- TypeScript project
- Phaser integration
- responsive canvas
- asset loading
- scene framework
- game configuration
- development environment

---

## M1 — Movement Prototype

Build:

- maze
- player movement
- keyboard input
- touch controls
- corridor dash (Shift + direction, triple-tap)
- collisions
- responsive scaling

Goal:

> Player can navigate the same maze smoothly on desktop and mobile portrait.

---

## M2 — Rabbit Gameplay

Build:

- spawn nodes
- normal rabbit
- dirty rabbit
- towel cleaning
- collection
- rabbit timer
- 2–3 concurrent rabbits per wave
- longer visibility durations
- basket counter

Goal:

> Complete the positive gameplay loop.

---

## M3 — Danger and Game Over

Build:

- two-black-ear rabbit
- danger collision
- Game Over
- retry flow

Goal:

> Complete the game's risk/reward loop.

---

## M4 — Level Progression

Build:

- level config
- Levels 1–10
- difficulty progression
- level unlocking
- scoring
- persistence

---

## M5 — Tutorial and Navigation

Build:

- Home
- onboarding
- How to Play
- Settings
- Level Select
- pause behavior

---

## M6 — Art and Audio Polish

Integrate:

- final sprites
- animations
- themes
- particles
- sound effects
- music

---

## M7 — Cross-Device QA

Test:

- desktop
- tablet
- Android portrait
- Android landscape
- iPhone portrait
- iPhone landscape
- resize behavior
- touch hold
- triple-tap dash
- Shift + arrow dash
- multi-rabbit occupancy
- multi-touch
- browser focus behavior

---

# 61. Product Success Criteria for First Playable Release

The first release succeeds if a new player can:

1. Open the game in a browser.
2. Understand how to move without external explanation.
3. Understand the three rabbit types.
4. Successfully clean a rabbit.
5. Complete Level 1.
6. Understand why they lost when touching a danger rabbit.
7. Retry without confusion.
8. Play comfortably using only touch controls on a mobile phone.
9. Complete gameplay without scrolling or zooming the browser.
10. Feel an obvious increase in challenge as levels progress.

---

# 62. Core Product Rule

Every future feature should reinforce one of these four actions:

**Find. Identify. Decide. Move.**

The maze provides spatial pressure.

Rabbit visibility provides time pressure.

Black ears provide decision pressure.

Increasing speed provides reflex pressure.

The game should remain simple enough that these rules are immediately understandable while becoming difficult enough that mastering them feels rewarding.

---

# 63. Follow-up Gameplay Fixes (v0.4)

This section is the additional fix/topic for the current playable build. It overrides earlier “one rabbit at a time” and “optional multi-rabbit” language.

## 63.1 Multiple rabbits (2 or 3 at once)

**Problem:** only one rabbit appears at a time, which makes the maze feel empty and removes split-attention pressure.

**Fix:** after the first spawn delay of a level, the maze should show **2 or 3 rabbits at once**, not 1.

Rules:

1. Each time the spawn system starts a wave (level start, or when the board needs refilling), roll **2 or 3** with equal chance.
2. Spawn that many rabbits onto distinct fair spawn nodes. They may appear together after the shared spawn delay, or stagger by a very short offset (≤ 150 ms) so they do not pop in as one sprite.
3. Each rabbit has its own visibility timer, kind roll, and hide/collect/danger outcome.
4. Never place two rabbits on the same node, on top of the player, or inside each other’s collision radius.
5. Cap **collectible** (normal / dirty) actives at the number of rabbits still required for the level. If the roll is 3 and only 1 rescue remains, spawn 1 collectible rabbit. Remaining slots may be danger rabbits on levels that allow them, or left empty.
6. When a rabbit is collected or hides, refill after the level spawn delay until the required rescue count is met. The next wave rolls 2 or 3 again.
7. Cleaning one dirty rabbit still pauses player movement; other rabbits keep their timers running unless the game is paused or Game Over.
8. Danger collision still ends the level immediately, even if other rabbits are on screen.

## 63.2 Rabbits stay visible longer

**Problem:** rabbits hide too quickly. Players often cannot reach them before they disappear.

**Fix:** increase visibility duration by about **1.2 seconds** at every level (see §18). Example: Level 1 from 5.0s to **6.2s**; Level 10 from 2.8s to **4.0s**.

Also:

- Keep the urgency warning in the final **0.75 seconds** (§20).
- The hide animation itself should not be an instant pop. Use a short, readable hide (about **400–500 ms**) of the rabbit ducking into the grass, then remove it.
- Fast-rescue bonus still uses 50% of the (now longer) visible duration (§31).

Do not make rabbits hide *faster*. The intent is more decision time, not a snappier vanish.

## 63.3 Corridor dash (Shift + arrow, or triple-tap)

**Problem:** walking a long straight corridor one hold at a time is slow once the maze is understood.

**Fix:** the player can skip to the **end of the open path in the chosen direction**.

### Triggers

Either trigger is enough. Both must produce the same dash:

| Input | How |
|---|---|
| Keyboard | **Shift + arrow**, or **Shift + WASD** |
| Keyboard without Shift | **3 quick taps** on the same arrow key or WASD key |
| Touch | **3 quick taps** on the same on-screen directional button |

Triple-tap window:

- Same direction three times
- At most **320 ms** between consecutive taps
- A different direction, CLEAN, or a gap longer than 320 ms resets the count

Holding a key or holding a touch button is still normal movement. Dash is only Shift-combo or the three discrete taps.

### Dash destination

From the player’s current tile, look **straight** in that direction.

The destination is the last walkable tile before a wall.

```text
Player → open → open → open → WALL

Dash destination = the last open tile
```

The dash:

- stays in a straight line (does not turn at intersections)
- continues through open intersections if the next tile in that direction is a path
- stops before walls, hedge ends, and maze bounds
- does nothing extra if the next tile is already a wall (player is already at the end)

### During the dash

- The player **slides** along the path. Do not teleport; rabbits on the path can still be collected, cleaned, or cause Game Over.
- Dash travel is faster than walking: about **2.5×** current level player speed, still capped so it remains readable.
- Another direction input, CLEAN, pause, or Game Over cancels the remainder of the dash.
- After the dash, the player stops on the destination tile unless a direction is still held, in which case normal movement resumes.

### Fairness

A dash into a danger rabbit still causes Game Over.

A dash that ends on a normal rabbit collects it. A dash that ends on a dirty rabbit does not auto-clean; the player must still press CLEAN.

---

# 64. v0.4 Acceptance Criteria

This follow-up is complete when:

- A level never stays on a single rabbit once the first wave has spawned, unless only one collectible rabbit remains.
- Observed active counts are 2 or 3 across repeated plays, not always the same number.
- Two rabbits never occupy the same spawn node.
- Level 1 rabbits remain visible about 6.2s; Level 10 about 4.0s.
- Rabbits hide with a short animation rather than vanishing in one frame.
- Shift + arrow / Shift + WASD moves the player to the last open tile in that direction.
- Three quick taps on the same keyboard or on-screen arrow do the same.
- Holding a direction still walks normally and does not accidentally dash.
- Dashing through a danger rabbit still triggers Game Over.
- Existing collect, clean, score, pause, and retry rules still hold.