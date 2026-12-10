import { describe, expect, it } from 'vitest';
import { memoryBoardStorage } from '@/board/storage';
import { GARDEN_SNAKE } from '@/snake/boardEntry';
import {
  APPLE_POINTS,
  BONUS_POINTS,
  BONUS_TICKS,
  GRID,
  newGame,
  step,
  tickMs,
  turn,
  type SnakeState,
} from '@/snake/logic';
import { loadSettings, loadStats, recordRun, saveSettings } from '@/snake/stats';

/** Deterministic rng: always picks the first free cell. */
const first = () => 0;

function game(mode: 'walls' | 'wrap' = 'walls'): SnakeState {
  const state = newGame(mode, first);
  state.food = { x: 0, y: 0 };
  return state;
}

describe('snake rules', () => {
  it('starts as a 3-long snake heading right from the middle', () => {
    const state = newGame('walls', first);
    expect(state.snake).toEqual([
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ]);
    expect(state.dir).toBe('right');
    expect(state.snake.some((p) => p.x === state.food.x && p.y === state.food.y)).toBe(false);
  });

  it('moves one cell per step and keeps its length', () => {
    const state = game();
    step(state, first);
    expect(state.snake[0]).toEqual({ x: 11, y: 10 });
    expect(state.snake).toHaveLength(3);
  });

  it('ignores reversing into its own neck and buffers up to two turns', () => {
    const state = game();
    expect(turn(state, 'left')).toBe(false);
    expect(turn(state, 'up')).toBe(true);
    expect(turn(state, 'down')).toBe(false); // opposite of the queued "up"
    expect(turn(state, 'left')).toBe(true);
    expect(turn(state, 'down')).toBe(false); // queue full
    step(state, first);
    expect(state.snake[0]).toEqual({ x: 10, y: 9 });
    step(state, first);
    expect(state.snake[0]).toEqual({ x: 9, y: 9 });
  });

  it('eats an apple: scores, grows by one, respawns the apple and speeds up', () => {
    const state = game();
    state.food = { x: 11, y: 10 };
    const before = tickMs(state);
    expect(step(state, first)).toContain('eat');
    expect(state.score).toBe(APPLE_POINTS);
    expect(state.eaten).toBe(1);
    expect(state.snake).toHaveLength(3);
    step(state, first);
    expect(state.snake).toHaveLength(4);
    expect(state.food).not.toEqual({ x: 11, y: 10 });
    expect(tickMs(state)).toBeLessThan(before);
  });

  it('dies at the fence in FENCED mode', () => {
    const state = game('walls');
    state.snake = [
      { x: GRID - 1, y: 5 },
      { x: GRID - 2, y: 5 },
      { x: GRID - 3, y: 5 },
    ];
    expect(step(state, first)).toEqual(['die']);
    expect(state.alive).toBe(false);
    expect(state.cause).toBe('wall');
  });

  it('tunnels to the other side in TUNNELS mode', () => {
    const state = game('wrap');
    state.snake = [
      { x: GRID - 1, y: 5 },
      { x: GRID - 2, y: 5 },
      { x: GRID - 3, y: 5 },
    ];
    step(state, first);
    expect(state.alive).toBe(true);
    expect(state.snake[0]).toEqual({ x: 0, y: 5 });
  });

  it('dies biting its own body', () => {
    const state = game();
    // A hook shape: heading up into its own segment.
    state.snake = [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 4 },
      { x: 5, y: 4 },
      { x: 4, y: 4 },
    ];
    state.dir = 'left';
    turn(state, 'up');
    expect(step(state, first)).toEqual(['die']);
    expect(state.cause).toBe('self');
  });

  it('may follow its own tail, since the tail moves away the same tick', () => {
    const state = game();
    state.snake = [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 4 },
      { x: 5, y: 4 },
    ];
    state.dir = 'left';
    turn(state, 'up');
    step(state, first);
    expect(state.alive).toBe(true);
  });

  it('spawns a timed golden carrot after a few apples; grabbing it pays a speed bonus', () => {
    const state = game();
    state.applesSinceBonus = 4;
    state.food = { x: 11, y: 10 };
    expect(step(state, first)).toContain('bonus-spawn');
    expect(state.bonus?.ticksLeft).toBe(BONUS_TICKS);

    state.bonus!.pos = { x: 12, y: 10 };
    const score = state.score;
    expect(step(state, first)).toContain('bonus-eat');
    expect(state.score - score).toBe(BONUS_POINTS + BONUS_TICKS);
    expect(state.bonus).toBeNull();
  });

  it('lets an ignored carrot expire', () => {
    const state = game();
    state.bonus = { pos: { x: 0, y: 19 }, ticksLeft: 1, total: BONUS_TICKS };
    expect(step(state, first)).toContain('bonus-expire');
    expect(state.bonus).toBeNull();
  });

  it('wins when the snake fills the whole patch', () => {
    const state = newGame('wrap', first, 2);
    state.snake = [
      { x: 1, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 1 },
    ];
    state.food = { x: 1, y: 1 };
    state.dir = 'down';
    expect(step(state, first)).toContain('win');
    expect(state.won).toBe(true);
  });
});

describe('snake stats', () => {
  it('records runs per mode and feeds the Games home card', () => {
    const storage = memoryBoardStorage();
    expect(GARDEN_SNAKE.standing(storage)).toBeNull();
    expect(recordRun(storage, { mode: 'walls', score: 120, eaten: 12, length: 15 }).newBest).toBe(
      true,
    );
    expect(recordRun(storage, { mode: 'walls', score: 80, eaten: 8, length: 11 }).newBest).toBe(
      false,
    );
    expect(recordRun(storage, { mode: 'wrap', score: 60, eaten: 6, length: 9 }).newBest).toBe(true);

    const stats = loadStats(storage);
    expect(stats).toEqual({
      best: { walls: 120, wrap: 60 },
      gamesPlayed: 3,
      applesEaten: 26,
      longest: 15,
    });
    expect(GARDEN_SNAKE.cardStats(storage).map((s) => s.value)).toEqual(['120', '3', '26']);
    expect(GARDEN_SNAKE.standing(storage)?.score).toBe(120);
  });

  it('survives corrupt saves and remembers the chosen mode', () => {
    const storage = memoryBoardStorage({ 'snake-stats': '{nope', 'snake-settings': '42' });
    expect(loadStats(storage).gamesPlayed).toBe(0);
    expect(loadSettings(storage).mode).toBe('walls');
    saveSettings(storage, { mode: 'wrap' });
    expect(loadSettings(storage).mode).toBe('wrap');
  });
});
