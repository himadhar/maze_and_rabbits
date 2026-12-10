import type { Direction } from './input/types';
import type { LayoutMetrics } from './layout/computeLayout';
import type { GameSettings } from './progress/settings';
import type { SpawnRabbitKind } from './rabbits/kind';

export interface GameTestHooks {
  ready: boolean;
  getPlayerPosition: () => { x: number; y: number };
  getInput: () => { direction: Direction; cleanHeld: boolean };
  consumeCleanPressed: () => boolean;
  getLayout?: () => LayoutMetrics | null;
  getBasket?: () => { collected: number; required: number };
  getRabbits?: () => Array<{
    kind: string;
    x: number;
    y: number;
    remainingVisibleMs: number;
  }>;
  setPlayerPosition?: (x: number, y: number) => void;
  spawnRabbit?: (kind: SpawnRabbitKind, x: number, y: number) => void;
  getGameOver?: () => boolean;
  restartLevel?: () => void;
  getScore?: () => number;
  getLevel?: () => number;
  getComplete?: () => boolean;
  getHighestUnlocked?: () => number;
  getScreen?: () => string;
  getPaused?: () => boolean;
  getSettings?: () => GameSettings;
  getTutorialCompleted?: () => boolean;
  getWorld?: () => string;
  getRabbitVisuals?: () => { active: number; hiding: number; party: number };
  setRabbitTimers?: (remainingVisibleMs: number) => void;
  getAudioUnlocked?: () => boolean;
  getFxBudget?: () => 'full' | 'reduced';
  getProfile?: () => { id: string; name: string };
  getProfiles?: () => string[];
}

declare global {
  interface Window {
    __mazeAndRabbits?: GameTestHooks;
  }
}

export function setGameTestHooks(hooks: GameTestHooks): void {
  if (typeof window === 'undefined') return;
  window.__mazeAndRabbits = {
    ...window.__mazeAndRabbits,
    ...hooks,
  };
}
