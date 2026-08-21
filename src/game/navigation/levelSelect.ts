import { LEVELS } from '../config/levels';

export function levelSelectItems(
  highestUnlockedLevel: number,
  total = LEVELS.length,
): Array<{ level: number; unlocked: boolean }> {
  return Array.from({ length: total }, (_, index) => {
    const level = index + 1;
    return { level, unlocked: level <= highestUnlockedLevel };
  });
}
