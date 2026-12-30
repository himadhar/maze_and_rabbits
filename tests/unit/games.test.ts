import { describe, expect, it } from 'vitest';
import { hasPlayed, type GameDescriptor } from '@/board/games';
import { memoryBoardStorage } from '@/board/storage';

const base: GameDescriptor = {
  id: 'g',
  title: 'G',
  tagline: '',
  statLabels: [],
  standing: () => null,
  cardStats: () => [],
};

describe('hasPlayed', () => {
  it('uses the standing for ranked games', () => {
    expect(hasPlayed(base, memoryBoardStorage())).toBe(false);
    expect(
      hasPlayed({ ...base, standing: () => ({ score: 0, stats: [] }) }, memoryBoardStorage()),
    ).toBe(true);
  });

  it('lets an unranked game say it was played', () => {
    expect(hasPlayed({ ...base, played: () => true }, memoryBoardStorage())).toBe(true);
  });

  it("takes the game's own word over its standing", () => {
    const game = { ...base, standing: () => ({ score: 5, stats: [] }), played: () => false };
    expect(hasPlayed(game, memoryBoardStorage())).toBe(false);
  });
});
