export interface LevelConfig {
  level: number;
  world: string;
  mazeId: string;
  playerSpeed: number;
  rabbitsRequired: number;
  rabbitVisibleMs: number;
  spawnDelayMs: number;
  normalProbability: number;
  dirtyProbability: number;
  dangerProbability: number;
  minActiveRabbits: number;
  maxActiveRabbits: number;
}

export const LEVELS: readonly LevelConfig[] = [
  {
    level: 1,
    world: 'Sunny Meadow',
    mazeId: 'maze-a',
    playerSpeed: 120,
    rabbitsRequired: 5,
    rabbitVisibleMs: 6200,
    spawnDelayMs: 1000,
    normalProbability: 0.7,
    dirtyProbability: 0.3,
    dangerProbability: 0,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 2,
    world: 'Sunny Meadow',
    mazeId: 'maze-a',
    playerSpeed: 135,
    rabbitsRequired: 7,
    rabbitVisibleMs: 5700,
    spawnDelayMs: 1000,
    normalProbability: 0.62,
    dirtyProbability: 0.3,
    dangerProbability: 0.08,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 3,
    world: 'Sunny Meadow',
    mazeId: 'maze-b',
    playerSpeed: 145,
    rabbitsRequired: 8,
    rabbitVisibleMs: 5400,
    spawnDelayMs: 900,
    normalProbability: 0.58,
    dirtyProbability: 0.3,
    dangerProbability: 0.12,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 4,
    world: 'Autumn Forest',
    mazeId: 'maze-c',
    playerSpeed: 155,
    rabbitsRequired: 10,
    rabbitVisibleMs: 5200,
    spawnDelayMs: 900,
    normalProbability: 0.56,
    dirtyProbability: 0.3,
    dangerProbability: 0.14,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 5,
    world: 'Autumn Forest',
    mazeId: 'maze-c',
    playerSpeed: 165,
    rabbitsRequired: 10,
    rabbitVisibleMs: 5000,
    spawnDelayMs: 800,
    normalProbability: 0.54,
    dirtyProbability: 0.3,
    dangerProbability: 0.16,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 6,
    world: 'Autumn Forest',
    mazeId: 'maze-d',
    playerSpeed: 175,
    rabbitsRequired: 12,
    rabbitVisibleMs: 4800,
    spawnDelayMs: 800,
    normalProbability: 0.52,
    dirtyProbability: 0.3,
    dangerProbability: 0.18,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 7,
    world: 'Winter Garden',
    mazeId: 'maze-e',
    playerSpeed: 185,
    rabbitsRequired: 12,
    rabbitVisibleMs: 4600,
    spawnDelayMs: 700,
    normalProbability: 0.5,
    dirtyProbability: 0.3,
    dangerProbability: 0.2,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 8,
    world: 'Winter Garden',
    mazeId: 'maze-e',
    playerSpeed: 195,
    rabbitsRequired: 14,
    rabbitVisibleMs: 4400,
    spawnDelayMs: 700,
    normalProbability: 0.48,
    dirtyProbability: 0.3,
    dangerProbability: 0.22,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 9,
    world: 'Winter Garden',
    mazeId: 'maze-f',
    playerSpeed: 205,
    rabbitsRequired: 15,
    rabbitVisibleMs: 4200,
    spawnDelayMs: 600,
    normalProbability: 0.47,
    dirtyProbability: 0.3,
    dangerProbability: 0.23,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
  {
    level: 10,
    world: 'Celebration Garden',
    mazeId: 'maze-f',
    playerSpeed: 215,
    rabbitsRequired: 15,
    rabbitVisibleMs: 4000,
    spawnDelayMs: 600,
    normalProbability: 0.45,
    dirtyProbability: 0.3,
    dangerProbability: 0.25,
    minActiveRabbits: 2,
    maxActiveRabbits: 3,
  },
];

export function getLevelConfig(level: number): LevelConfig {
  const config = LEVELS.find((item) => item.level === level);
  if (!config) {
    throw new Error(`Unknown level: ${level}`);
  }
  return config;
}
