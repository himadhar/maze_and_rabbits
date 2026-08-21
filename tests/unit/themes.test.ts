import { describe, expect, it } from 'vitest';
import { hedgeMask, hedgeRotation, hedgeShape } from '@/game/assets/hedge';
import { themeForWorld, WORLD_THEMES } from '@/game/config/themes';
import { MAZE_A } from '@/game/maze/mazeA';

describe('themeForWorld', () => {
  it('maps each world to a distinct hedge/path palette', () => {
    const meadow = themeForWorld('Sunny Meadow');
    const autumn = themeForWorld('Autumn Forest');
    const winter = themeForWorld('Winter Garden');
    const party = themeForWorld('Celebration Garden');

    expect(meadow.id).toBe('meadow');
    expect(autumn.id).toBe('autumn');
    expect(winter.id).toBe('winter');
    expect(party.id).toBe('celebration');

    expect(new Set([meadow.hedge, autumn.hedge, winter.hedge, party.hedge]).size).toBe(4);
    expect(new Set([meadow.path, autumn.path, winter.path, party.path]).size).toBe(4);
    expect(winter.snow).toBe(true);
    expect(meadow.snow).toBe(false);
    expect(party.confetti).toBe(true);
    expect(autumn.confetti).toBe(false);
  });

  it('falls back to Sunny Meadow for unknown worlds', () => {
    expect(themeForWorld('Mystery Woods')).toEqual(WORLD_THEMES.meadow);
  });
});

describe('hedge autotile', () => {
  it('classifies a fully surrounded interior wall as a cross', () => {
    expect(hedgeShape(0b1111)).toBe('cross');
    expect(hedgeRotation(0b1111)).toBe(0);
  });

  it('classifies opposite neighbors as a straight hedge and corners as corners', () => {
    expect(hedgeShape(0b0101)).toBe('straight');
    expect(hedgeRotation(0b0101)).toBe(0);
    expect(hedgeShape(0b1010)).toBe('straight');
    expect(hedgeRotation(0b1010)).toBe(90);
    expect(hedgeShape(0b0011)).toBe('corner');
    expect(hedgeShape(0b0111)).toBe('tee');
    expect(hedgeShape(0b0001)).toBe('end');
    expect(hedgeShape(0)).toBe('isolated');
  });

  it('reads maze-a neighbor bits without changing collision geometry', () => {
    expect(hedgeMask(MAZE_A, 0, 0)).toBeGreaterThan(0);
    expect(MAZE_A.isWall(1, 1)).toBe(false);
    expect(MAZE_A.id).toBe('maze-a');
  });
});
