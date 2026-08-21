import Phaser from 'phaser';
import { ANIM_KEYS, ASSET_KEYS } from '../assets/keys';
import type { Player } from '../entities/Player';
import { playerCelebrateScale, type PlayerPose } from './presentation';

const POSE_ANIM: Record<PlayerPose, string> = {
  idle: ANIM_KEYS.playerIdle,
  walk: ANIM_KEYS.playerWalk,
  clean: ANIM_KEYS.playerClean,
  celebrate: ANIM_KEYS.playerCelebrate,
  gameover: ANIM_KEYS.playerGameover,
};

export class PlayerView {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private facing = 1;

  constructor(scene: Phaser.Scene, player: Player) {
    this.sprite = scene.add.sprite(player.x, player.y, ASSET_KEYS.player);
    this.sprite.setDepth(10);
    this.sprite.setDisplaySize(36, 36);
  }

  sync(player: Player, pose: PlayerPose, directionX: number, frozen: boolean, finale = false): void {
    this.sprite.setPosition(player.x, player.y);
    const size = 36 * (pose === 'celebrate' ? playerCelebrateScale(finale) : 1);
    this.sprite.setDisplaySize(size, size);
    if (directionX < 0) this.facing = -1;
    if (directionX > 0) this.facing = 1;
    this.sprite.setFlipX(this.facing < 0);

    const anim = POSE_ANIM[pose];
    if (this.sprite.anims.currentAnim?.key !== anim) {
      if (this.sprite.anims.animationManager.exists(anim)) {
        this.sprite.play(anim);
      } else {
        this.sprite.setTexture(ASSET_KEYS.player);
      }
    }

    if (frozen && pose !== 'celebrate') {
      this.sprite.anims.pause();
      return;
    }
    if (this.sprite.anims.isPaused) this.sprite.anims.resume();
  }

  flashClean(): void {
    this.sprite.setTint(0xffe08a);
    this.sprite.scene.time.delayedCall(140, () => {
      this.sprite.clearTint();
    });
  }
}
