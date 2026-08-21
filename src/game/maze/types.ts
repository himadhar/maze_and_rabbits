export interface Vec2 {
  x: number;
  y: number;
}

export type TileKind = 0 | 1;

export interface TileCoord {
  col: number;
  row: number;
}

export interface MazeDefinition {
  id: string;
  tiles: TileKind[][];
  playerStart: TileCoord;
  spawnNodes: TileCoord[];
}
