/** Pure Snake rules: no DOM, no timers. `step` advances one tick and reports what happened. */

export type Dir = 'up' | 'down' | 'left' | 'right';
/** `walls`: hitting the fence ends the run. `wrap`: the snake tunnels to the other side. */
export type Mode = 'walls' | 'wrap';

export interface Point {
  x: number;
  y: number;
}

export interface Bonus {
  pos: Point;
  ticksLeft: number;
  total: number;
}

export interface SnakeState {
  cols: number;
  rows: number;
  mode: Mode;
  /** Head first. */
  snake: Point[];
  dir: Dir;
  /** Buffered turns (max 2) so quick double-taps like up→left both register. */
  queue: Dir[];
  food: Point;
  bonus: Bonus | null;
  score: number;
  eaten: number;
  grow: number;
  alive: boolean;
  won: boolean;
  /** Why the run ended, for the Game Over copy. */
  cause: 'wall' | 'self' | null;
  applesSinceBonus: number;
}

export type SnakeEvent = 'eat' | 'bonus-eat' | 'bonus-spawn' | 'bonus-expire' | 'die' | 'win';

export const GRID = 20;
export const START_LENGTH = 3;
export const APPLE_POINTS = 10;
export const BONUS_POINTS = 50;
export const BONUS_TICKS = 45;
const MAX_QUEUE = 2;

const VECTORS: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function newGame(mode: Mode, rng: () => number = Math.random, size = GRID): SnakeState {
  const y = Math.floor(size / 2);
  const headX = Math.floor(size / 2);
  const snake = Array.from({ length: START_LENGTH }, (_, i) => ({ x: headX - i, y }));
  const state: SnakeState = {
    cols: size,
    rows: size,
    mode,
    snake,
    dir: 'right',
    queue: [],
    food: { x: 0, y: 0 },
    bonus: null,
    score: 0,
    eaten: 0,
    grow: 0,
    alive: true,
    won: false,
    cause: null,
    applesSinceBonus: 0,
  };
  state.food = randomFreeCell(state, rng) ?? { x: 0, y: 0 };
  return state;
}

/** Queue a turn. Reversing straight into your own neck and repeats are ignored. */
export function turn(state: SnakeState, dir: Dir): boolean {
  const last = state.queue[state.queue.length - 1] ?? state.dir;
  if (dir === last || dir === OPPOSITE[last]) return false;
  if (state.queue.length >= MAX_QUEUE) return false;
  state.queue.push(dir);
  return true;
}

/** Milliseconds per tick: starts relaxed and speeds up with every apple. */
export function tickMs(state: Pick<SnakeState, 'eaten'>): number {
  return Math.max(62, 150 - state.eaten * 3);
}

export function step(state: SnakeState, rng: () => number = Math.random): SnakeEvent[] {
  if (!state.alive) return [];
  const events: SnakeEvent[] = [];
  state.dir = state.queue.shift() ?? state.dir;

  const head = state.snake[0];
  const vector = VECTORS[state.dir];
  let next = { x: head.x + vector.x, y: head.y + vector.y };
  const outside = next.x < 0 || next.y < 0 || next.x >= state.cols || next.y >= state.rows;
  if (outside) {
    if (state.mode === 'walls') return die(state, events, 'wall');
    next = { x: (next.x + state.cols) % state.cols, y: (next.y + state.rows) % state.rows };
  }

  // The tail moves out of the way this tick unless the snake is growing.
  const body = state.grow > 0 ? state.snake : state.snake.slice(0, -1);
  if (body.some((part) => same(part, next))) return die(state, events, 'self');

  state.snake.unshift(next);
  if (state.grow > 0) state.grow -= 1;
  else state.snake.pop();

  const hadBonus = state.bonus !== null;
  if (same(next, state.food)) {
    state.score += APPLE_POINTS;
    state.eaten += 1;
    state.grow += 1;
    state.applesSinceBonus += 1;
    events.push('eat');
    const food = randomFreeCell(state, rng);
    if (!food) return win(state, events);
    state.food = food;
    if (!state.bonus && state.applesSinceBonus >= 5 && rng() < 0.6) {
      const pos = randomFreeCell(state, rng);
      if (pos) {
        state.bonus = { pos, ticksLeft: BONUS_TICKS, total: BONUS_TICKS };
        state.applesSinceBonus = 0;
        events.push('bonus-spawn');
      }
    }
  }

  if (state.bonus && hadBonus) {
    if (same(next, state.bonus.pos)) {
      // Faster grabs are worth more.
      state.score += BONUS_POINTS + state.bonus.ticksLeft;
      state.grow += 2;
      state.bonus = null;
      events.push('bonus-eat');
    } else {
      state.bonus.ticksLeft -= 1;
      if (state.bonus.ticksLeft <= 0) {
        state.bonus = null;
        events.push('bonus-expire');
      }
    }
  }

  if (state.snake.length + state.grow >= state.cols * state.rows) return win(state, events);
  return events;
}

export function same(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

function die(state: SnakeState, events: SnakeEvent[], cause: 'wall' | 'self'): SnakeEvent[] {
  state.alive = false;
  state.cause = cause;
  events.push('die');
  return events;
}

function win(state: SnakeState, events: SnakeEvent[]): SnakeEvent[] {
  state.alive = false;
  state.won = true;
  events.push('win');
  return events;
}

function randomFreeCell(state: SnakeState, rng: () => number): Point | null {
  const taken = new Set(state.snake.map((p) => p.y * state.cols + p.x));
  taken.add(state.food.y * state.cols + state.food.x);
  if (state.bonus) taken.add(state.bonus.pos.y * state.cols + state.bonus.pos.x);
  const free: number[] = [];
  for (let i = 0; i < state.cols * state.rows; i += 1) if (!taken.has(i)) free.push(i);
  if (free.length === 0) return null;
  const index = free[Math.min(free.length - 1, Math.floor(rng() * free.length))];
  return { x: index % state.cols, y: Math.floor(index / state.cols) };
}
