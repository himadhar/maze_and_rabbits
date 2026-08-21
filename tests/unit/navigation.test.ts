import { describe, expect, it } from 'vitest';
import { getLevelConfig } from '@/game/config/levels';
import { levelIntroCopy } from '@/game/navigation/levelIntro';
import { levelSelectItems } from '@/game/navigation/levelSelect';
import { resolveBootScreen } from '@/game/navigation/resolveBootScreen';
import { resolveShowTouchControls } from '@/game/progress/settings';

describe('resolveBootScreen', () => {
  it('sends first-run players to How to Play', () => {
    expect(resolveBootScreen({ tutorialCompleted: false, search: '' })).toEqual({
      screen: 'how-to-play',
    });
  });

  it('sends returning players to Home', () => {
    expect(resolveBootScreen({ tutorialCompleted: true, search: '' })).toEqual({
      screen: 'home',
    });
  });

  it('lets ?level=N skip Home and the tutorial for QA', () => {
    expect(resolveBootScreen({ tutorialCompleted: false, search: '?level=4' })).toEqual({
      screen: 'playing',
      level: 4,
    });
  });
});

describe('levelSelectItems', () => {
  it('locks every level after the highest unlocked level', () => {
    const items = levelSelectItems(3);
    expect(items).toHaveLength(10);
    expect(items.filter((item) => item.unlocked).map((item) => item.level)).toEqual([1, 2, 3]);
    expect(items[3]).toEqual({ level: 4, unlocked: false });
  });
});

describe('levelIntroCopy', () => {
  it('shows the rescue goal and omits danger copy on Level 1', () => {
    expect(levelIntroCopy(getLevelConfig(1))).toEqual({
      title: 'LEVEL 1',
      goal: 'Rescue 5 rabbits',
      warning: null,
    });
  });

  it('warns when danger rabbits can appear', () => {
    expect(levelIntroCopy(getLevelConfig(2)).warning).toMatch(/black ears/i);
    expect(levelIntroCopy(getLevelConfig(6)).warning).toMatch(/more often/i);
  });
});

describe('resolveShowTouchControls', () => {
  it('honors AUTO, ON, and OFF without inventing a second layout path', () => {
    expect(resolveShowTouchControls('auto', true)).toBe(true);
    expect(resolveShowTouchControls('auto', false)).toBe(false);
    expect(resolveShowTouchControls('on', false)).toBe(true);
    expect(resolveShowTouchControls('off', true)).toBe(false);
  });
});
