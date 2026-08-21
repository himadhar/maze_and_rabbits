import { MAZE_TILES, TILE_SIZE } from '../config/constants';
import type { MazeDefinition, TileCoord, TileKind, Vec2 } from './types';

export class Maze {
  readonly id: string;
  readonly tiles: TileKind[][];
  readonly playerStart: TileCoord;
  readonly spawnNodes: TileCoord[];

  constructor(definition: MazeDefinition) {
    this.id = definition.id;
    this.tiles = definition.tiles;
    this.playerStart = definition.playerStart;
    this.spawnNodes = definition.spawnNodes;
    validateMaze(this.tiles, this.playerStart, this.spawnNodes);
  }

  get rows(): number {
    return this.tiles.length;
  }

  get cols(): number {
    return this.tiles[0]?.length ?? 0;
  }

  isInside(col: number, row: number): boolean {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
  }

  isWall(col: number, row: number): boolean {
    if (!this.isInside(col, row)) return true;
    return this.tiles[row][col] === 1;
  }

  isPath(col: number, row: number): boolean {
    return this.isInside(col, row) && this.tiles[row][col] === 0;
  }

  tileToWorldCenter(col: number, row: number): Vec2 {
    return {
      x: col * TILE_SIZE + TILE_SIZE / 2,
      y: row * TILE_SIZE + TILE_SIZE / 2,
    };
  }

  worldToTile(x: number, y: number): { col: number; row: number } {
    return {
      col: Math.floor(x / TILE_SIZE),
      row: Math.floor(y / TILE_SIZE),
    };
  }

  playerStartWorld(): Vec2 {
    return this.tileToWorldCenter(this.playerStart.col, this.playerStart.row);
  }
}

export function parseMazeGrid(rows: string[]): TileKind[][] {
  return rows.map((row) =>
    [...row].map((cell) => {
      if (cell === '#') return 1;
      if (cell === '.') return 0;
      throw new Error(`Invalid maze cell: ${cell}`);
    }),
  );
}

function validateMaze(tiles: TileKind[][], playerStart: TileCoord, spawnNodes: TileCoord[]): void {
  if (tiles.length !== MAZE_TILES) {
    throw new Error(`Maze must be ${MAZE_TILES} rows`);
  }
  for (const row of tiles) {
    if (row.length !== MAZE_TILES) {
      throw new Error(`Maze must be ${MAZE_TILES} columns`);
    }
  }
  const { col, row } = playerStart;
  if (tiles[row]?.[col] !== 0) {
    throw new Error('Player start must be a path tile');
  }
  if (spawnNodes.length === 0) {
    throw new Error('Maze must declare spawn nodes');
  }
  for (const node of spawnNodes) {
    if (tiles[node.row]?.[node.col] !== 0) {
      throw new Error(`Spawn node ${node.col},${node.row} must be a path tile`);
    }
    if (node.col === playerStart.col && node.row === playerStart.row) {
      throw new Error('Spawn node cannot be the player start');
    }
  }
}
