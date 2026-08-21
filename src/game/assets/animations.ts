import Phaser from 'phaser';
import { ANIM_KEYS } from './keys';

const PLAYER_ANIMS: Array<{
  key: string;
  prefix: string;
  count: number;
  rate: number;
  repeat: number;
}> = [
  { key: ANIM_KEYS.playerIdle, prefix: 'player-idle-', count: 2, rate: 2, repeat: -1 },
  { key: ANIM_KEYS.playerWalk, prefix: 'player-walk-', count: 4, rate: 8, repeat: -1 },
  { key: ANIM_KEYS.playerClean, prefix: 'player-clean-', count: 3, rate: 10, repeat: 0 },
  { key: ANIM_KEYS.playerCelebrate, prefix: 'player-celebrate-', count: 4, rate: 8, repeat: -1 },
  { key: ANIM_KEYS.playerGameover, prefix: 'player-gameover-', count: 2, rate: 2, repeat: -1 },
];

export function createAnimations(scene: Phaser.Scene): void {
  for (const anim of PLAYER_ANIMS) {
    if (scene.anims.exists(anim.key)) continue;
    scene.anims.create({
      key: anim.key,
      frames: Array.from({ length: anim.count }, (_, index) => ({
        key: `${anim.prefix}${index}`,
      })),
      frameRate: anim.rate,
      repeat: anim.repeat,
    });
  }
}
