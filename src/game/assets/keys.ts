export const ASSET_KEYS = {
  path: 'tile-path',
  wall: 'tile-wall',
  wallTop: 'tile-wall-top',
  player: 'player',
  rabbitNormal: 'rabbit-normal',
  rabbitDirty: 'rabbit-dirty',
  rabbitCleaned: 'rabbit-cleaned',
  rabbitDanger: 'rabbit-danger',
  sparkle: 'fx-sparkle',
  puff: 'fx-puff',
  confetti: 'fx-confetti',
  snow: 'fx-snow',
  flower: 'decor-flower',
  rock: 'decor-rock',
  mushroom: 'decor-mushroom',
  tree: 'decor-tree',
  leaf: 'decor-leaf',
  snowcap: 'decor-snow',
  fence: 'decor-fence',
  signpost: 'decor-signpost',
  lantern: 'decor-lantern',
  pumpkin: 'decor-pumpkin',
} as const;

export const ANIM_KEYS = {
  playerIdle: 'player-idle',
  playerWalk: 'player-walk',
  playerClean: 'player-clean',
  playerCelebrate: 'player-celebrate',
  playerGameover: 'player-gameover',
} as const;

export const ASSET_PATHS = {
  path: '/assets/maze/path.png',
  wall: '/assets/maze/wall.png',
  wallTop: '/assets/maze/wall-top.png',
  player: '/assets/player/idle.png',
  rabbitNormal: '/assets/rabbits/normal.png',
  rabbitDirty: '/assets/rabbits/dirty.png',
  rabbitCleaned: '/assets/rabbits/cleaned.png',
  rabbitDanger: '/assets/rabbits/danger.png',
} as const;

export function hedgeTextureKey(themeId: string, shape: string): string {
  return `tile-hedge-${themeId}-${shape}`;
}

export function pathTextureKey(themeId: string): string {
  return `tile-path-${themeId}`;
}
