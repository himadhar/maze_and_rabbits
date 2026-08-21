import type { HapticKind } from './types';

export const HAPTIC_PATTERNS: Record<HapticKind, number[]> = {
  collect: [12],
  clean: [28],
  danger: [40, 30, 70],
};

export function vibrateWith(
  pattern: number[],
  vibrate: ((pattern: number | number[]) => boolean) | undefined,
): void {
  if (!vibrate) return;
  try {
    vibrate(pattern);
  } catch {
    // Unsupported browsers throw; haptics must never break gameplay.
  }
}
