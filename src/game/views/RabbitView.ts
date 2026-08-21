import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/keys';
import type { Rabbit, RabbitKind } from '../entities/Rabbit';
import { completeFx, rabbitHideTransform, type PresentationCue } from './presentation';

const KIND_KEYS: Record<RabbitKind, string> = {
  normal: ASSET_KEYS.rabbitNormal,
  dirty: ASSET_KEYS.rabbitDirty,
  cleaned: ASSET_KEYS.rabbitCleaned,
  danger: ASSET_KEYS.rabbitDanger,
};

const BASE_SCALE = 36 / 72;
const PARTY_SPOTS = [
  { x: 180, y: 200 },
  { x: 540, y: 200 },
  { x: 240, y: 520 },
  { x: 480, y: 520 },
];

interface BoundRabbit {
  sprite: Phaser.GameObjects.Image;
  hop: number;
  entering: boolean;
  hiding: boolean;
  hideElapsed: number;
  x: number;
  y: number;
}

export class RabbitView {
  private readonly bound = new Map<number, BoundRabbit>();
  private readonly party: Phaser.GameObjects.Image[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  visualCount(): { active: number; hiding: number; party: number } {
    let active = 0;
    let hiding = 0;
    for (const item of this.bound.values()) {
      if (item.hiding) hiding += 1;
      else active += 1;
    }
    return { active, hiding, party: this.party.length };
  }

  reset(): void {
    for (const item of this.bound.values()) item.sprite.destroy();
    this.bound.clear();
    this.clearParty();
  }

  sync(
    rabbits: readonly Rabbit[],
    frozen: boolean,
    dtMs: number,
    cues: readonly PresentationCue[] = [],
  ): void {
    const seen = new Set(rabbits.map((rabbit) => rabbit.id));
    const collected = new Set(cues.filter((cue) => cue.type === 'collect').map((cue) => cue.id));

    for (const [id, item] of this.bound) {
      if (seen.has(id)) continue;
      if (collected.has(id)) {
        item.sprite.destroy();
        this.bound.delete(id);
        continue;
      }
      item.hiding = true;
    }

    for (const rabbit of rabbits) {
      this.syncOne(rabbit, frozen, dtMs);
    }

    for (const [id, item] of [...this.bound.entries()]) {
      if (!item.hiding) continue;
      if (!frozen) item.hideElapsed += dtMs;
      const duck = rabbitHideTransform(item.hideElapsed);
      item.sprite.setPosition(item.x, item.y + duck.sunk);
      item.sprite.setScale(BASE_SCALE * duck.scaleX, BASE_SCALE * duck.scaleY);
      if (duck.done) {
        item.sprite.destroy();
        this.bound.delete(id);
      }
    }

    for (const cue of cues) {
      if (cue.type === 'complete' && cue.finale) {
        this.spawnParty(completeFx(true, true).extraRabbits);
      }
    }

    if (!frozen) {
      for (const sprite of this.party) {
        sprite.y += Math.sin(this.scene.time.now / 180 + sprite.x) * 0.15;
      }
    }
  }

  private spawnParty(count: number): void {
    this.clearParty();
    for (let i = 0; i < count; i += 1) {
      const spot = PARTY_SPOTS[i % PARTY_SPOTS.length];
      const sprite = this.scene.add
        .image(spot.x, spot.y, ASSET_KEYS.rabbitNormal)
        .setDepth(9)
        .setScale(BASE_SCALE * 1.15);
      this.party.push(sprite);
    }
  }

  private clearParty(): void {
    for (const sprite of this.party) sprite.destroy();
    this.party.length = 0;
  }

  private syncOne(rabbit: Rabbit, frozen: boolean, dtMs: number): void {
    const key = KIND_KEYS[rabbit.kind];
    let item = this.bound.get(rabbit.id);
    if (!item) {
      const sprite = this.scene.add.image(rabbit.x, rabbit.y, key).setDepth(8);
      item = {
        sprite,
        hop: 0,
        entering: !frozen,
        hiding: false,
        hideElapsed: 0,
        x: rabbit.x,
        y: rabbit.y,
      };
      sprite.setScale(frozen ? BASE_SCALE : 0.12);
      if (!frozen) {
        this.scene.tweens.add({
          targets: sprite,
          scale: BASE_SCALE,
          duration: 180,
          ease: 'Back.Out',
          onComplete: () => {
            const current = this.bound.get(rabbit.id);
            if (current) current.entering = false;
          },
        });
      }
      this.bound.set(rabbit.id, item);
    } else if (item.sprite.texture.key !== key) {
      item.sprite.setTexture(key);
    }

    item.x = rabbit.x;
    item.y = rabbit.y;
    if (item.hiding) return;

    if (!frozen) item.hop += dtMs / (rabbit.kind === 'danger' ? 140 : 180);
    const bounce = Math.sin(item.hop) * (rabbit.kind === 'danger' ? 3.2 : 2.2);
    item.sprite.setVisible(true);
    item.sprite.setOrigin(0.5, 0.5);
    item.sprite.setPosition(rabbit.x, rabbit.y + bounce);
    if (!item.entering) {
      const squash = frozen ? 1 : 1 + Math.sin(item.hop) * 0.05;
      item.sprite.setScale(BASE_SCALE * squash, BASE_SCALE * (2 - squash));
    }
    item.sprite.setAlpha(rabbit.urgent ? 0.62 + 0.38 * pulse(item.hop * 2) : 1);
    if (rabbit.kind === 'danger') item.sprite.setTint(0xffd0d0);
    else item.sprite.clearTint();
  }
}

function pulse(now: number): number {
  return 0.5 + 0.5 * Math.sin(now);
}
