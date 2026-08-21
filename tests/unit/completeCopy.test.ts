import { describe, expect, it } from 'vitest';
import { LEVELS } from '@/game/config/levels';
import {
  campaignRabbitsRequired,
  completeOverlayModel,
  formatBestTime,
} from '@/game/ui/completeCopy';

describe('completeOverlayModel', () => {
  it('keeps mid-run complete copy on NEXT LEVEL and HOME', () => {
    const model = completeOverlayModel({
      level: 1,
      collected: 5,
      required: 5,
      score: 1500,
      isFinal: false,
      bestTimeMs: 12_000,
    });
    expect(model.title).toBe('LEVEL 1 COMPLETE');
    expect(model.primaryLabel).toBe('NEXT LEVEL');
    expect(model.showLevels).toBe(false);
    expect(model.rescued).toBe('5 / 5');
    expect(model.scoreLabel).toBe('Score:');
    expect(model.bestTime).toBe('0:12');
  });

  it('builds the Level 10 YOU DID IT screen from §58', () => {
    const model = completeOverlayModel({
      level: 10,
      collected: 15,
      required: 15,
      score: 18450,
      isFinal: true,
      bestTimeMs: 125_000,
    });
    expect(model.title).toBe('YOU DID IT!');
    expect(model.copy).toBe('All the rabbits are safe!');
    expect(model.primaryLabel).toBe('PLAY AGAIN');
    expect(model.showLevels).toBe(true);
    expect(model.rescued).toBe(String(campaignRabbitsRequired()));
    expect(model.scoreLabel).toBe('Final Score:');
    expect(model.bestTime).toBe('2:05');
  });
});

describe('campaign and time helpers', () => {
  it('counts every configured rescue across Levels 1–10', () => {
    expect(campaignRabbitsRequired()).toBe(108);
    expect(LEVELS.reduce((sum, level) => sum + level.rabbitsRequired, 0)).toBe(108);
  });

  it('formats best time as m:ss and dashes when missing', () => {
    expect(formatBestTime(0)).toBe('0:00');
    expect(formatBestTime(61_000)).toBe('1:01');
    expect(formatBestTime(undefined)).toBe('—');
  });
});
