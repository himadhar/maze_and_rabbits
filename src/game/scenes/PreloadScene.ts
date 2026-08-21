import Phaser from 'phaser';
import { createAnimations } from '../assets/animations';
import { generatePlaceholderTextures } from '../assets/placeholders';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  create(): void {
    generatePlaceholderTextures(this);
    createAnimations(this);
    this.registry.set('assetsReady', true);
    this.game.events.emit('assetsready');
  }
}
