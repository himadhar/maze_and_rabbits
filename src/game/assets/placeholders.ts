import Phaser from 'phaser';
import { TILE_SIZE } from '../config/constants';
import { WORLD_THEMES, type WorldTheme } from '../config/themes';
import { ASSET_KEYS, hedgeTextureKey, pathTextureKey } from './keys';
import type { HedgeShape } from './hedge';

const TILE_ART = TILE_SIZE * 2;
const ACTOR_ART = 72;
const DECOR_ART = 40;
const FX_ART = 16;
const HEDGE_SHAPES: HedgeShape[] = ['isolated', 'end', 'straight', 'corner', 'tee', 'cross'];

export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  const graphics = scene.make.graphics({}, false);
  for (const theme of Object.values(WORLD_THEMES)) {
    stampPath(graphics, pathTextureKey(theme.id), theme);
    for (const shape of HEDGE_SHAPES) {
      stampHedge(graphics, hedgeTextureKey(theme.id, shape), theme, shape);
    }
  }
  stampPath(graphics, ASSET_KEYS.path, WORLD_THEMES.meadow);
  stampHedge(graphics, ASSET_KEYS.wall, WORLD_THEMES.meadow, 'cross');
  stampHedge(graphics, ASSET_KEYS.wallTop, WORLD_THEMES.meadow, 'isolated');

  stampPlayer(graphics, ASSET_KEYS.player, 'idle', 0);
  stampPlayer(graphics, 'player-idle-0', 'idle', 0);
  stampPlayer(graphics, 'player-idle-1', 'idle', 1);
  stampPlayer(graphics, 'player-walk-0', 'walk', 0);
  stampPlayer(graphics, 'player-walk-1', 'walk', 1);
  stampPlayer(graphics, 'player-walk-2', 'walk', 2);
  stampPlayer(graphics, 'player-walk-3', 'walk', 3);
  stampPlayer(graphics, 'player-clean-0', 'clean', 0);
  stampPlayer(graphics, 'player-clean-1', 'clean', 1);
  stampPlayer(graphics, 'player-clean-2', 'clean', 2);
  stampPlayer(graphics, 'player-celebrate-0', 'celebrate', 0);
  stampPlayer(graphics, 'player-celebrate-1', 'celebrate', 1);
  stampPlayer(graphics, 'player-celebrate-2', 'celebrate', 2);
  stampPlayer(graphics, 'player-celebrate-3', 'celebrate', 3);
  stampPlayer(graphics, 'player-gameover-0', 'gameover', 0);
  stampPlayer(graphics, 'player-gameover-1', 'gameover', 1);

  stampRabbit(graphics, ASSET_KEYS.rabbitNormal, {
    dirty: false,
    sparkle: false,
    danger: false,
    hop: 0,
  });
  stampRabbit(graphics, ASSET_KEYS.rabbitDirty, {
    dirty: true,
    sparkle: false,
    danger: false,
    hop: 0,
  });
  stampRabbit(graphics, ASSET_KEYS.rabbitCleaned, {
    dirty: false,
    sparkle: true,
    danger: false,
    hop: 0,
  });
  stampRabbit(graphics, ASSET_KEYS.rabbitDanger, {
    dirty: false,
    sparkle: false,
    danger: true,
    hop: 0,
  });

  stampDecor(graphics, ASSET_KEYS.flower, 'flower');
  stampDecor(graphics, ASSET_KEYS.rock, 'rock');
  stampDecor(graphics, ASSET_KEYS.mushroom, 'mushroom');
  stampDecor(graphics, ASSET_KEYS.tree, 'tree');
  stampDecor(graphics, ASSET_KEYS.leaf, 'leaf');
  stampDecor(graphics, ASSET_KEYS.snowcap, 'snow');
  stampDecor(graphics, ASSET_KEYS.fence, 'fence');
  stampDecor(graphics, ASSET_KEYS.signpost, 'signpost');
  stampDecor(graphics, ASSET_KEYS.lantern, 'lantern');
  stampDecor(graphics, ASSET_KEYS.pumpkin, 'pumpkin');

  stampFx(graphics, ASSET_KEYS.sparkle, 0xfff4a8);
  stampFx(graphics, ASSET_KEYS.puff, 0xf0e6d2);
  stampFx(graphics, ASSET_KEYS.confetti, 0xff5a7a);
  stampFx(graphics, ASSET_KEYS.snow, 0xf7fbff);
  graphics.destroy();
}

function stampPath(graphics: Phaser.GameObjects.Graphics, key: string, theme: WorldTheme): void {
  graphics.clear();
  graphics.fillStyle(theme.grass, 1);
  graphics.fillRect(0, 0, TILE_ART, TILE_ART);
  graphics.fillStyle(theme.pathShadow, 1);
  graphics.fillRoundedRect(8, 8, TILE_ART - 16, TILE_ART - 16, 10);
  graphics.fillStyle(theme.path, 1);
  graphics.fillRoundedRect(12, 12, TILE_ART - 24, TILE_ART - 24, 8);
  graphics.fillStyle(theme.grass, 0.35);
  graphics.fillCircle(22, 70, 6);
  graphics.fillCircle(74, 24, 5);
  graphics.generateTexture(key, TILE_ART, TILE_ART);
}

function stampHedge(
  graphics: Phaser.GameObjects.Graphics,
  key: string,
  theme: WorldTheme,
  shape: HedgeShape,
): void {
  graphics.clear();
  graphics.fillStyle(theme.grass, 1);
  graphics.fillRect(0, 0, TILE_ART, TILE_ART);
  graphics.fillStyle(theme.hedgeShadow, 1);
  fillHedgeBody(graphics, shape, 0);
  graphics.fillStyle(theme.hedge, 1);
  fillHedgeBody(graphics, shape, 4);
  graphics.fillStyle(theme.hedgeLeaf, 1);
  graphics.fillCircle(28, 26, 10);
  graphics.fillCircle(64, 34, 12);
  graphics.fillCircle(44, 62, 11);
  if (theme.snow) {
    graphics.fillStyle(0xf4f8fb, 1);
    graphics.fillRoundedRect(18, 8, 60, 14, 8);
  }
  graphics.generateTexture(key, TILE_ART, TILE_ART);
}

function fillHedgeBody(
  graphics: Phaser.GameObjects.Graphics,
  shape: HedgeShape,
  inset: number,
): void {
  const x = 10 + inset;
  const y = 10 + inset;
  const size = TILE_ART - 20 - inset * 2;
  const mid = TILE_ART / 2;
  const thick = 28 - inset;
  graphics.fillRoundedRect(x, y, size, size, 14);
  if (shape === 'isolated') return;
  if (shape === 'end' || shape === 'straight' || shape === 'tee' || shape === 'cross') {
    graphics.fillRect(mid - thick / 2, 0, thick, TILE_ART);
  }
  if (shape === 'straight' || shape === 'corner' || shape === 'tee' || shape === 'cross') {
    graphics.fillRect(0, mid - thick / 2, TILE_ART, thick);
  }
}

function stampPlayer(
  graphics: Phaser.GameObjects.Graphics,
  key: string,
  pose: 'idle' | 'walk' | 'clean' | 'celebrate' | 'gameover',
  frame: number,
): void {
  graphics.clear();
  const bob = pose === 'idle' ? frame * 2 : 0;
  const step = pose === 'walk' ? (frame % 2 === 0 ? -5 : 5) : 0;
  const arms =
    pose === 'celebrate'
      ? -16 - (frame % 2) * 4
      : pose === 'clean'
        ? 8 + frame * 6
        : pose === 'gameover'
          ? 10
          : 0;
  const lean = pose === 'gameover' ? 4 : 0;

  graphics.fillStyle(0x1d3b1c, 0.28);
  graphics.fillEllipse(36, 66, 28, 8);
  graphics.fillStyle(0x3d5a2a, 1);
  graphics.fillRoundedRect(22 + step, 46 + bob, 10, 18, 4);
  graphics.fillRoundedRect(40 - step, 46 + bob, 10, 18, 4);
  graphics.fillStyle(0x5a3a1c, 1);
  graphics.fillRoundedRect(22 + step, 60 + bob, 10, 8, 3);
  graphics.fillRoundedRect(40 - step, 60 + bob, 10, 8, 3);
  graphics.fillStyle(0x3f8a3c, 1);
  graphics.fillRoundedRect(18 + lean, 28 + bob, 36, 26, 8);
  graphics.fillStyle(0xf6f0d8, 1);
  graphics.fillCircle(36 + lean, 22 + bob, 14);
  graphics.fillStyle(0x1d1d1d, 1);
  if (pose === 'gameover') {
    graphics.fillRect(28, 18 + bob, 6, 2);
    graphics.fillRect(40, 18 + bob, 6, 2);
  } else {
    graphics.fillCircle(31 + lean, 20 + bob, 2);
    graphics.fillCircle(41 + lean, 20 + bob, 2);
  }
  graphics.fillStyle(0xe23b2e, 1);
  graphics.fillTriangle(36 + lean, 24 + bob, 33 + lean, 28 + bob, 39 + lean, 28 + bob);
  graphics.fillStyle(0xd2a54a, 1);
  graphics.fillEllipse(36 + lean, 10 + bob, 34, 12);
  graphics.fillStyle(0xc08a32, 1);
  graphics.fillRect(20 + lean, 10 + bob, 32, 4);
  graphics.fillStyle(0xf6f0d8, 1);
  graphics.fillRoundedRect(14 + lean, 32 + bob + arms, 10, 16, 4);
  graphics.fillRoundedRect(48 + lean, 32 + bob - arms, 10, 16, 4);
  if (pose === 'clean') {
    graphics.fillStyle(0xf4f1ea, 1);
    graphics.fillRoundedRect(46 + frame * 4, 24 + bob, 22, 14, 4);
    graphics.fillStyle(0xd4c4a0, 1);
    graphics.fillRect(48 + frame * 4, 28 + bob, 18, 3);
  }
  if (pose === 'celebrate') {
    graphics.fillStyle(0xffe08a, 1);
    graphics.fillCircle(18, 8, 3);
    graphics.fillCircle(54, 6 + frame, 3);
  }
  graphics.generateTexture(key, ACTOR_ART, ACTOR_ART);
}

function stampRabbit(
  graphics: Phaser.GameObjects.Graphics,
  key: string,
  options: { dirty: boolean; sparkle: boolean; danger: boolean; hop: number },
): void {
  graphics.clear();
  const hop = options.hop;
  graphics.fillStyle(0x1d3b1c, 0.28);
  graphics.fillEllipse(36, 66 - hop, 26, 8);
  if (options.danger) {
    graphics.fillStyle(0xd62828, 1);
    graphics.fillTriangle(36, 2, 28, 12, 44, 12);
  }
  const leftBlack = options.dirty || options.danger;
  const rightBlack = options.danger;
  graphics.fillStyle(leftBlack ? 0x1a1512 : 0xf7f1e4, 1);
  graphics.fillRoundedRect(16, 4 - hop, 12, 26, 6);
  if (!leftBlack) {
    graphics.fillStyle(0xf3a3b4, 1);
    graphics.fillRoundedRect(19, 10 - hop, 6, 16, 3);
  }
  graphics.fillStyle(rightBlack ? 0x1a1512 : 0xf7f1e4, 1);
  graphics.fillRoundedRect(44, 4 - hop, 12, 26, 6);
  if (!rightBlack) {
    graphics.fillStyle(0xf3a3b4, 1);
    graphics.fillRoundedRect(47, 10 - hop, 6, 16, 3);
  }
  graphics.fillStyle(0xf7f1e4, 1);
  graphics.fillCircle(36, 42 - hop, 18);
  graphics.fillStyle(0x1d1d1d, 1);
  graphics.fillCircle(30, 38 - hop, 3);
  graphics.fillCircle(42, 38 - hop, 3);
  if (options.danger) {
    graphics.fillRect(26, 32 - hop, 8, 3);
    graphics.fillRect(38, 32 - hop, 8, 3);
    graphics.fillStyle(0x5a2030, 1);
    graphics.fillTriangle(36, 52 - hop, 30, 46 - hop, 42, 46 - hop);
  } else {
    graphics.fillStyle(0xe07a90, 1);
    graphics.fillCircle(36, 46 - hop, 3);
  }
  if (options.sparkle) {
    graphics.fillStyle(0xffe08a, 1);
    graphics.fillCircle(16, 30, 3);
    graphics.fillCircle(56, 26, 3);
    graphics.fillCircle(40, 16, 2);
  }
  graphics.generateTexture(key, ACTOR_ART, ACTOR_ART);
}

function stampDecor(graphics: Phaser.GameObjects.Graphics, key: string, kind: string): void {
  graphics.clear();
  if (kind === 'flower') {
    graphics.fillStyle(0xff7eb6, 1);
    graphics.fillCircle(20, 18, 7);
    graphics.fillCircle(12, 24, 7);
    graphics.fillCircle(28, 24, 7);
    graphics.fillStyle(0xffe08a, 1);
    graphics.fillCircle(20, 22, 4);
  } else if (kind === 'rock') {
    graphics.fillStyle(0x7a756c, 1);
    graphics.fillRoundedRect(8, 18, 24, 16, 6);
  } else if (kind === 'mushroom') {
    graphics.fillStyle(0xf4e4c8, 1);
    graphics.fillRect(16, 20, 8, 14);
    graphics.fillStyle(0xd64545, 1);
    graphics.fillEllipse(20, 18, 24, 16);
    graphics.fillStyle(0xfff6ea, 1);
    graphics.fillCircle(14, 16, 3);
  } else if (kind === 'tree') {
    graphics.fillStyle(0x6b3a24, 1);
    graphics.fillRect(16, 22, 8, 14);
    graphics.fillStyle(0x2f7a32, 1);
    graphics.fillCircle(20, 16, 12);
  } else if (kind === 'leaf') {
    graphics.fillStyle(0xd0651a, 1);
    graphics.fillEllipse(20, 20, 18, 10);
  } else if (kind === 'snow') {
    graphics.fillStyle(0xf7fbff, 1);
    graphics.fillCircle(20, 20, 6);
    graphics.fillCircle(14, 24, 4);
  } else if (kind === 'fence') {
    graphics.fillStyle(0x8a5a28, 1);
    graphics.fillRect(8, 10, 4, 24);
    graphics.fillRect(28, 10, 4, 24);
    graphics.fillRect(6, 16, 28, 4);
  } else if (kind === 'signpost') {
    graphics.fillStyle(0x6b3a24, 1);
    graphics.fillRect(18, 12, 4, 24);
    graphics.fillStyle(0xe2c48a, 1);
    graphics.fillRoundedRect(8, 10, 24, 12, 3);
  } else if (kind === 'lantern') {
    graphics.fillStyle(0x3d2114, 1);
    graphics.fillRect(16, 8, 8, 6);
    graphics.fillStyle(0xffc14d, 1);
    graphics.fillRoundedRect(12, 14, 16, 18, 4);
  } else {
    graphics.fillStyle(0xe07a20, 1);
    graphics.fillEllipse(20, 22, 22, 16);
    graphics.fillStyle(0x3d2114, 1);
    graphics.fillRect(18, 10, 4, 8);
  }
  graphics.generateTexture(key, DECOR_ART, DECOR_ART);
}

function stampFx(graphics: Phaser.GameObjects.Graphics, key: string, color: number): void {
  graphics.clear();
  graphics.fillStyle(color, 1);
  graphics.fillCircle(FX_ART / 2, FX_ART / 2, 6);
  graphics.generateTexture(key, FX_ART, FX_ART);
}
