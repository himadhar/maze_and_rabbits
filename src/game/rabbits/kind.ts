export type SpawnRabbitKind = 'normal' | 'dirty' | 'danger';

export function pickCollectibleKind(
  config: {
    normalProbability: number;
    dirtyProbability: number;
  },
  random: () => number,
): Exclude<SpawnRabbitKind, 'danger'> {
  const total = config.normalProbability + config.dirtyProbability;
  if (total <= 0) return 'normal';
  return random() * total < config.normalProbability ? 'normal' : 'dirty';
}

export function pickRabbitKind(
  config: {
    normalProbability: number;
    dirtyProbability: number;
    dangerProbability?: number;
  },
  random: () => number,
): SpawnRabbitKind {
  const dangerProbability = config.dangerProbability ?? 0;
  const total = config.normalProbability + config.dirtyProbability + dangerProbability;
  if (total <= 0) return 'normal';
  const roll = random() * total;
  if (roll < config.normalProbability) return 'normal';
  if (roll < config.normalProbability + config.dirtyProbability) return 'dirty';
  return 'danger';
}
