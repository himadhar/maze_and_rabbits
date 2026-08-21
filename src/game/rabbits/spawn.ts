import { MIN_DANGER_SPAWN_TILE_DISTANCE, MIN_SPAWN_TILE_DISTANCE } from '../config/constants';
import type { TileCoord } from '../maze/types';
import type { SpawnRabbitKind } from './kind';

export interface ChooseSpawnNodeOptions {
  nodes: TileCoord[];
  player: TileCoord;
  lastNode: TileCoord | null;
  occupied: TileCoord[];
  minTileDistance: number;
  random: () => number;
}

export function minSpawnDistanceForKind(kind: SpawnRabbitKind): number {
  return kind === 'danger' ? MIN_DANGER_SPAWN_TILE_DISTANCE : MIN_SPAWN_TILE_DISTANCE;
}

export function tileDistance(a: TileCoord, b: TileCoord): number {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
}

export function sameTile(a: TileCoord, b: TileCoord): boolean {
  return a.col === b.col && a.row === b.row;
}

export function chooseSpawnNode(options: ChooseSpawnNodeOptions): TileCoord | null {
  const { nodes, player, lastNode, occupied, minTileDistance, random } = options;
  if (nodes.length === 0) return null;

  const unoccupied = nodes.filter((node) => !occupied.some((item) => sameTile(item, node)));
  const pool = unoccupied.length > 0 ? unoccupied : nodes;

  const preferred = pool.filter((node) => {
    if (lastNode && sameTile(node, lastNode)) return false;
    return tileDistance(node, player) >= minTileDistance;
  });
  if (preferred.length > 0) {
    return pick(preferred, random);
  }

  const distant = pool.filter((node) => tileDistance(node, player) >= minTileDistance);
  if (distant.length > 0) {
    return pick(distant, random);
  }

  const farthest = [...pool].sort((a, b) => tileDistance(b, player) - tileDistance(a, player))[0];
  return farthest ?? null;
}

function pick(nodes: TileCoord[], random: () => number): TileCoord {
  const index = Math.min(nodes.length - 1, Math.floor(random() * nodes.length));
  return nodes[index];
}
