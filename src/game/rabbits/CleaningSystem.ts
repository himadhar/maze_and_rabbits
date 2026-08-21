import type { Rabbit } from '../entities/Rabbit';

export function tryClean(
  rabbit: Rabbit,
  inRange: boolean,
  cleanPressed: boolean,
  alreadyCleaning: boolean,
): boolean {
  if (!cleanPressed || alreadyCleaning || !inRange || rabbit.kind !== 'dirty') {
    return false;
  }
  rabbit.kind = 'cleaned';
  return true;
}
