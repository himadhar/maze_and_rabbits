export type WorldThemeId = 'meadow' | 'autumn' | 'winter' | 'celebration';

export type DecorKind =
  | 'flower'
  | 'rock'
  | 'mushroom'
  | 'tree'
  | 'leaf'
  | 'snow'
  | 'fence'
  | 'signpost'
  | 'lantern'
  | 'pumpkin';

export interface WorldTheme {
  id: WorldThemeId;
  world: string;
  hedge: number;
  hedgeLeaf: number;
  hedgeShadow: number;
  path: number;
  pathShadow: number;
  grass: number;
  canvas: number;
  snow: boolean;
  confetti: boolean;
  seed: number;
}

export const WORLD_THEMES: Record<WorldThemeId, WorldTheme> = {
  meadow: {
    id: 'meadow',
    world: 'Sunny Meadow',
    hedge: 0x2f7a32,
    hedgeLeaf: 0x56b14a,
    hedgeShadow: 0x1d4d22,
    path: 0xe2c48a,
    pathShadow: 0xc49a62,
    grass: 0x7faf3e,
    canvas: 0x5d8c3e,
    snow: false,
    confetti: false,
    seed: 11,
  },
  autumn: {
    id: 'autumn',
    world: 'Autumn Forest',
    hedge: 0x6a3a18,
    hedgeLeaf: 0xd0651a,
    hedgeShadow: 0x3d220e,
    path: 0xc48a4a,
    pathShadow: 0x8a5a28,
    grass: 0xa35a1c,
    canvas: 0x7a4420,
    snow: false,
    confetti: false,
    seed: 23,
  },
  winter: {
    id: 'winter',
    world: 'Winter Garden',
    hedge: 0x4d6d72,
    hedgeLeaf: 0xdfeaf0,
    hedgeShadow: 0x2a4048,
    path: 0xd7e4ee,
    pathShadow: 0xa8c0d0,
    grass: 0x8aa4b0,
    canvas: 0x6f8b96,
    snow: true,
    confetti: false,
    seed: 41,
  },
  celebration: {
    id: 'celebration',
    world: 'Celebration Garden',
    hedge: 0x3b5b9c,
    hedgeLeaf: 0xe23b6e,
    hedgeShadow: 0x24386a,
    path: 0xffe08a,
    pathShadow: 0xe0b85a,
    grass: 0x4caf7a,
    canvas: 0x3f8a6a,
    snow: false,
    confetti: true,
    seed: 67,
  },
};

const WORLD_LOOKUP: Record<string, WorldThemeId> = {
  'Sunny Meadow': 'meadow',
  'Autumn Forest': 'autumn',
  'Winter Garden': 'winter',
  'Celebration Garden': 'celebration',
};

export function themeForWorld(world: string): WorldTheme {
  return WORLD_THEMES[WORLD_LOOKUP[world] ?? 'meadow'];
}

export function decorationAt(
  theme: WorldTheme,
  col: number,
  row: number,
  wall: boolean,
): DecorKind | null {
  const n = Math.abs(col * 17 + row * 31 + theme.seed * 13) % 12;
  if (wall) {
    if (n === 0) return 'tree';
    if (n === 1) return theme.id === 'autumn' ? 'pumpkin' : 'fence';
    if (n === 2) return theme.id === 'celebration' ? 'lantern' : 'signpost';
    if (n === 3 && theme.snow) return 'snow';
    return null;
  }
  if (n === 0) return theme.id === 'autumn' ? 'mushroom' : 'flower';
  if (n === 1) return theme.id === 'autumn' ? 'leaf' : 'rock';
  if (n === 2 && theme.snow) return 'snow';
  if (n === 3 && theme.id === 'celebration') return 'flower';
  return null;
}
