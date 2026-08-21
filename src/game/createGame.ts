import Phaser from 'phaser';
import type { AudioBus } from './audio/AudioBus';
import { LOGICAL_SIZE } from './config/constants';
import type { InputManager } from './input/InputManager';
import type { ProgressionStore } from './progress/ProgressionStore';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { PreloadScene } from './scenes/PreloadScene';
import type { GameOverView } from './ui/GameOverView';
import type { HudView } from './ui/HudView';
import type { LevelCompleteView } from './ui/LevelCompleteView';

export function createGame(
  parent: string | HTMLElement,
  input: InputManager,
  hudView: HudView,
  gameOverView: GameOverView,
  levelCompleteView: LevelCompleteView,
  progress: ProgressionStore,
  audio: AudioBus,
): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: LOGICAL_SIZE,
    height: LOGICAL_SIZE,
    backgroundColor: '#5d8c3e',
    antialias: true,
    roundPixels: true,
    banner: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    callbacks: {
      preBoot: (game) => {
        game.registry.set('inputManager', input);
        game.registry.set('hudView', hudView);
        game.registry.set('gameOverView', gameOverView);
        game.registry.set('levelCompleteView', levelCompleteView);
        game.registry.set('progress', progress);
        game.registry.set('audio', audio);
      },
    },
    scene: [BootScene, PreloadScene, GameScene],
  });
}
