import Phaser from 'phaser';
import { LOGICAL_SIZE } from '../config/constants';
import { themeForWorld } from '../config/themes';
import { ASSET_KEYS } from '../assets/keys';
import { completeFx, fxBudget, type FxBudget, type PresentationCue } from './presentation';

export class FxView {
  private readonly sparkle: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly puff: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly confetti: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly snow: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly flowers: Phaser.GameObjects.Particles.ParticleEmitter;
  private snowing = false;

  constructor(scene: Phaser.Scene) {
    this.sparkle = scene.add.particles(0, 0, ASSET_KEYS.sparkle, {
      lifespan: 420,
      speed: { min: 30, max: 110 },
      scale: { start: 0.9, end: 0 },
      emitting: false,
    });
    this.puff = scene.add.particles(0, 0, ASSET_KEYS.puff, {
      lifespan: 360,
      speed: { min: 10, max: 50 },
      scale: { start: 0.8, end: 0.1 },
      emitting: false,
    });
    this.confetti = scene.add.particles(0, 0, ASSET_KEYS.confetti, {
      lifespan: 1400,
      speed: { min: 80, max: 220 },
      gravityY: 220,
      scale: { start: 1, end: 0.2 },
      emitting: false,
    });
    this.snow = scene.add.particles(0, 0, ASSET_KEYS.snow, {
      x: { min: 0, max: LOGICAL_SIZE },
      y: -8,
      lifespan: 4200,
      speedY: { min: 18, max: 42 },
      speedX: { min: -12, max: 12 },
      scale: { min: 0.4, max: 0.9 },
      frequency: 90,
      emitting: false,
      quantity: 1,
    });
    this.flowers = scene.add.particles(0, 0, ASSET_KEYS.flower, {
      lifespan: 1600,
      speed: { min: 40, max: 140 },
      gravityY: 160,
      scale: { start: 0.7, end: 0.15 },
      emitting: false,
    });
    this.sparkle.setDepth(20);
    this.puff.setDepth(19);
    this.confetti.setDepth(21);
    this.snow.setDepth(6);
    this.flowers.setDepth(21);
  }

  applyTheme(world: string, frozen: boolean): void {
    const theme = themeForWorld(world);
    this.snowing = theme.snow;
    const reduced = currentBudget() === 'reduced';
    this.snow.frequency = reduced ? 240 : 90;
    this.snow.emitting = theme.snow && !frozen && !reduced;
  }

  setFrozen(frozen: boolean): void {
    if (frozen) {
      this.sparkle.pause();
      this.puff.pause();
      this.confetti.pause();
      this.snow.pause();
      this.flowers.pause();
    } else {
      this.sparkle.resume();
      this.puff.resume();
      this.confetti.resume();
      this.snow.resume();
      this.flowers.resume();
    }
    this.snow.emitting = this.snowing && !frozen && currentBudget() !== 'reduced';
  }

  handle(
    cues: readonly PresentationCue[],
    world: string,
    frozen: boolean,
    budget: FxBudget = currentBudget(),
  ): void {
    if (frozen) return;
    const party = themeForWorld(world).confetti;
    const puff = budget === 'reduced' ? 3 : 8;
    const sparkle = budget === 'reduced' ? 5 : 14;
    for (const cue of cues) {
      if (cue.type === 'spawn') this.puff.explode(puff, cue.x, cue.y);
      if (cue.type === 'clean') this.sparkle.explode(sparkle, cue.x, cue.y);
      if (cue.type === 'collect') this.sparkle.explode(Math.max(3, sparkle - 4), cue.x, cue.y);
      if (cue.type === 'danger') {
        this.puff.explode(puff + 4, cue.x, cue.y);
        this.confetti.explode(budget === 'reduced' ? 3 : 8, cue.x, cue.y);
      }
      if (cue.type === 'hide') this.puff.explode(Math.max(2, puff - 2), cue.x, cue.y);
      if (cue.type === 'complete') {
        const burst = completeFx(cue.finale, party, budget);
        this.confetti.explode(burst.confetti, LOGICAL_SIZE / 2, LOGICAL_SIZE / 2);
        if (burst.sparkle > 0) {
          this.sparkle.explode(burst.sparkle, LOGICAL_SIZE / 2, 180);
        }
        if (burst.flowers > 0) {
          this.flowers.explode(burst.flowers, LOGICAL_SIZE / 2, 220);
          this.flowers.explode(Math.ceil(burst.flowers / 2), 180, 280);
          this.flowers.explode(Math.ceil(burst.flowers / 2), 540, 280);
        }
      }
    }
  }
}

function currentBudget(): FxBudget {
  const maze = document.getElementById('maze-stage')?.clientWidth ?? LOGICAL_SIZE;
  const reduced =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  return fxBudget(maze, reduced);
}
