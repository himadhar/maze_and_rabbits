import { describe, expect, it } from 'vitest';
import { memoryBoardStorage } from '@/board/storage';
import { GOPHER_WHACK } from '@/gopher/boardEntry';
import { WHACK_STATS_KEY, emptyStats, loadStats, recordRound } from '@/gopher/stats';

describe('gopher whack stats', () => {
  it('records finished rounds and feeds the Games home card', () => {
    const storage = memoryBoardStorage();
    expect(GOPHER_WHACK.standing(storage)).toBeNull();
    expect(GOPHER_WHACK.cardStats(storage).map((s) => s.value)).toEqual(['0', '0', '0']);

    expect(recordRound(storage, { score: 12, bonked: 10 }).newBest).toBe(true);
    expect(recordRound(storage, { score: 7, bonked: 6 }).newBest).toBe(false);
    expect(recordRound(storage, { score: 12, bonked: 9 }).newBest).toBe(false);

    expect(loadStats(storage)).toEqual({ best: 12, roundsPlayed: 3, gophersBonked: 25 });
    const card = GOPHER_WHACK.cardStats(storage);
    expect(card.map((s) => s.label)).toEqual(['Best score', 'Rounds played', 'Gophers bonked']);
    expect(card.map((s) => s.value)).toEqual(['12', '3', '25']);
    expect(GOPHER_WHACK.standing(storage)).toEqual({
      score: 12,
      stats: [{ label: 'Rounds', value: '3' }],
    });
  });

  it('counts a zero-score round as played', () => {
    const storage = memoryBoardStorage();
    expect(recordRound(storage, { score: 0, bonked: 0 }).newBest).toBe(false);
    expect(GOPHER_WHACK.standing(storage)?.score).toBe(0);
  });

  it('survives corrupt saves', () => {
    for (const raw of ['{nope', '42', 'null']) {
      const storage = memoryBoardStorage({ [WHACK_STATS_KEY]: raw });
      expect(loadStats(storage)).toEqual(emptyStats());
    }
    const storage = memoryBoardStorage({
      [WHACK_STATS_KEY]: '{"best":-5,"roundsPlayed":"x","gophersBonked":2.9}',
    });
    expect(loadStats(storage)).toEqual({ best: 0, roundsPlayed: 0, gophersBonked: 2 });
  });

  it('describes itself to the board', () => {
    expect(GOPHER_WHACK.id).toBe('gopher-whack');
    expect(GOPHER_WHACK.statLabels).toEqual(['Rounds']);
  });
});
