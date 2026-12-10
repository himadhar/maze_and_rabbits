import { describe, expect, it } from 'vitest';
import { memoryBoardStorage } from '@/board/storage';
import { HEN_CATCH } from '@/hen/boardEntry';
import { HEN_STATS_KEY, emptyStats, loadStats, recordRound } from '@/hen/stats';

describe('hen catch stats', () => {
  it('records finished rounds and feeds the Games home card', () => {
    const storage = memoryBoardStorage();

    expect(recordRound(storage, { score: 12, caught: 9 }).newBest).toBe(true);
    expect(recordRound(storage, { score: 7, caught: 7 }).newBest).toBe(false);

    expect(loadStats(storage)).toEqual({ best: 12, roundsPlayed: 2, eggsCaught: 16 });
    const card = HEN_CATCH.cardStats(storage);
    expect(card.map((s) => s.label)).toEqual(['Best score', 'Rounds played', 'Eggs caught']);
    expect(card.map((s) => s.value)).toEqual(['12', '2', '16']);
    expect(HEN_CATCH.standing(storage)).toEqual({
      score: 12,
      stats: [{ label: 'Rounds', value: '2' }],
    });
  });

  it('counts a zero-score round as played', () => {
    const storage = memoryBoardStorage();
    expect(recordRound(storage, { score: 0, caught: 0 }).newBest).toBe(false);
    expect(loadStats(storage).roundsPlayed).toBe(1);
    const standing = HEN_CATCH.standing(storage);
    expect(standing).not.toBeNull();
    expect(standing?.score).toBe(0);
  });

  it('survives corrupt saves', () => {
    for (const raw of ['not json', '[]', 'null']) {
      const storage = memoryBoardStorage({ [HEN_STATS_KEY]: raw });
      expect(() => loadStats(storage)).not.toThrow();
      expect(loadStats(storage)).toEqual(emptyStats());
    }
    const storage = memoryBoardStorage({
      [HEN_STATS_KEY]: '{"best":-4,"roundsPlayed":"x","eggsCaught":1.9}',
    });
    expect(loadStats(storage)).toEqual({ best: 0, roundsPlayed: 0, eggsCaught: 1 });
  });

  it('describes itself to the board', () => {
    const storage = memoryBoardStorage();
    expect(HEN_CATCH.id).toBe('hen-catch');
    expect(HEN_CATCH.title).toBe('Hen Catch');
    expect(HEN_CATCH.statLabels).toEqual(['Rounds']);
    expect(HEN_CATCH.standing(storage)).toBeNull();
    expect(HEN_CATCH.cardStats(storage).map((s) => s.value)).toEqual(['0', '0', '0']);
  });
});
