import Phaser from 'phaser';
import { LOGICAL_SIZE, TILE_SIZE } from '../config/constants';
import { decorationAt, themeForWorld, type WorldTheme } from '../config/themes';
import { hedgeMask, hedgeRotation, hedgeShape } from '../assets/hedge';
import { ASSET_KEYS, hedgeTextureKey, pathTextureKey } from '../assets/keys';
import type { Maze } from '../maze/Maze';

const DECOR_KEYS = {
  flower: ASSET_KEYS.flower,
  rock: ASSET_KEYS.rock,
  mushroom: ASSET_KEYS.mushroom,
  tree: ASSET_KEYS.tree,
  leaf: ASSET_KEYS.leaf,
  snow: ASSET_KEYS.snowcap,
  fence: ASSET_KEYS.fence,
  signpost: ASSET_KEYS.signpost,
  lantern: ASSET_KEYS.lantern,
  pumpkin: ASSET_KEYS.pumpkin,
} as const;

export class MazeView {
  private layer: Phaser.GameObjects.RenderTexture | null = null;
  private themeId = '';

  constructor(
    private readonly scene: Phaser.Scene,
    private maze: Maze,
  ) {}

  /** Swap the layout; the next applyTheme repaints even if the world is unchanged. */
  setMaze(maze: Maze): void {
    if (maze === this.maze) return;
    this.maze = maze;
    this.themeId = '';
  }

  applyTheme(world: string): void {
    const theme = themeForWorld(world);
    if (theme.id === this.themeId && this.layer) return;
    this.themeId = theme.id;
    this.layer?.destroy();
    this.scene.cameras.main.setBackgroundColor(theme.canvas);
    this.layer = this.paint(theme);
  }

  private paint(theme: WorldTheme): Phaser.GameObjects.RenderTexture {
    const layer = this.scene.add
      .renderTexture(0, 0, LOGICAL_SIZE, LOGICAL_SIZE)
      .setOrigin(0, 0)
      .setDepth(0);

    const stamp = this.scene.add.image(0, 0, ASSET_KEYS.path).setVisible(false);
    for (let row = 0; row < this.maze.rows; row += 1) {
      for (let col = 0; col < this.maze.cols; col += 1) {
        const center = this.maze.tileToWorldCenter(col, row);
        if (this.maze.isWall(col, row)) {
          const mask = hedgeMask(this.maze, col, row);
          const key = hedgeTextureKey(theme.id, hedgeShape(mask));
          stamp
            .setTexture(this.scene.textures.exists(key) ? key : ASSET_KEYS.wall)
            .setDisplaySize(TILE_SIZE, TILE_SIZE)
            .setAngle(hedgeRotation(mask))
            .setPosition(center.x, center.y);
        } else {
          const key = pathTextureKey(theme.id);
          stamp
            .setTexture(this.scene.textures.exists(key) ? key : ASSET_KEYS.path)
            .setDisplaySize(TILE_SIZE, TILE_SIZE)
            .setAngle(0)
            .setPosition(center.x, center.y);
        }
        layer.draw(stamp);

        const decor = decorationAt(theme, col, row, this.maze.isWall(col, row));
        if (!decor) continue;
        const offset = this.maze.isWall(col, row) ? 0 : 12;
        stamp
          .setTexture(DECOR_KEYS[decor])
          .setDisplaySize(18, 18)
          .setAngle(0)
          .setPosition(center.x + (col % 2 === 0 ? -offset : offset), center.y - 4);
        layer.draw(stamp);
      }
    }
    stamp.destroy();
    return layer;
  }
}
