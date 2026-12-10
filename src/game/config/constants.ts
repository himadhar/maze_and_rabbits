export const LOGICAL_SIZE = 720;
export const MAZE_TILES = 15;
export const TILE_SIZE = LOGICAL_SIZE / MAZE_TILES;
export const PLAYER_RADIUS = 16;
export const PLAYER_SPEED_CAP = 225;
export const RABBIT_RADIUS = 14;
export const CLEAN_DURATION_MS = 400;
export const VISIBILITY_WARNING_MS = 750;
export const MIN_SPAWN_TILE_DISTANCE = 3;
export const MIN_DANGER_SPAWN_TILE_DISTANCE = 5;
export const FAST_RESCUE_RATIO = 0.5;
export const DASH_TAP_WINDOW_MS = 320;
export const DASH_SPEED_MULTIPLIER = 2.5;
export const PROGRESS_STORAGE_KEY = 'maze-and-rabbits-progress';
export const SETTINGS_STORAGE_KEY = 'maze-and-rabbits-settings';
export const SCORE = {
  normal: 100,
  dirty: 200,
  levelComplete: 500,
  fastRescue: 50,
  perfect: 250,
} as const;

export const LAYOUT = {
  margin: 12,
  hudHeight: 52,
  hudGap: 16,
  stackedControlsHeight: 128,
  desktopCleanHeight: 80,
  landscapeSideWidth: 112,
  minTouchTarget: 44,
  preferredTouchTarget: 56,
  cleanButtonSize: 80,
  desktopMinWidth: 1024,
  tabletMinWidth: 768,
} as const;
