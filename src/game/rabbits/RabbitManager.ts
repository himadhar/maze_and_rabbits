import { CLEAN_DURATION_MS } from '../config/constants';
import type { LevelConfig } from '../config/levels';
import { Rabbit, type RabbitKind } from '../entities/Rabbit';
import type { Maze } from '../maze/Maze';
import { ScoreRun } from '../scoring/score';
import { tryClean } from './CleaningSystem';
import { pickCollectibleKind, pickRabbitKind, type SpawnRabbitKind } from './kind';
import { inRabbitRange } from './range';
import { chooseSpawnNode, minSpawnDistanceForKind } from './spawn';

export interface GameOverInfo {
  level: number;
  collected: number;
  required: number;
  score: number;
}

export function rollActiveCount(min: number, max: number, random: () => number): number {
  const lo = Math.max(1, Math.min(min, max));
  const hi = Math.max(lo, max);
  if (hi === lo) return lo;
  return lo + Math.floor(random() * (hi - lo + 1));
}

export class RabbitManager {
  collected = 0;
  private activeRabbits: Rabbit[] = [];
  private spawnWaitMs: number;
  private cleaningRemainingMs = 0;
  private lastNode: { col: number; row: number } | null = null;
  private nextId = 1;
  private failed = false;
  private completed = false;
  private readonly scoreRun = new ScoreRun();
  private config: LevelConfig;
  private removedThisUpdate = false;

  constructor(
    private maze: Maze,
    config: LevelConfig,
    private readonly random: () => number = Math.random,
  ) {
    this.config = config;
    this.spawnWaitMs = config.spawnDelayMs;
  }

  get active(): Rabbit | null {
    return this.activeRabbits[0] ?? null;
  }

  get actives(): readonly Rabbit[] {
    return this.activeRabbits;
  }

  get required(): number {
    return this.config.rabbitsRequired;
  }

  get isCleaning(): boolean {
    return this.cleaningRemainingMs > 0;
  }

  get isGameOver(): boolean {
    return this.failed;
  }

  get isComplete(): boolean {
    return this.completed;
  }

  get score(): number {
    return this.scoreRun.score;
  }

  get perfect(): boolean {
    return this.scoreRun.perfect;
  }

  get elapsedMs(): number {
    return this.scoreRun.elapsedMs;
  }

  get gameOver(): GameOverInfo | null {
    if (!this.failed) return null;
    return {
      level: this.config.level,
      collected: this.collected,
      required: this.config.rabbitsRequired,
      score: this.scoreRun.score,
    };
  }

  update(
    dtMs: number,
    player: { x: number; y: number; radius: number },
    cleanPressed: boolean,
  ): void {
    if (this.failed || this.completed) return;

    this.removedThisUpdate = false;
    const dt = Math.max(0, dtMs);
    this.scoreRun.tick(dt);

    if (this.cleaningRemainingMs > 0) {
      this.cleaningRemainingMs = Math.max(0, this.cleaningRemainingMs - dt);
    }

    for (const rabbit of this.activeRabbits) {
      if (rabbit.kind === 'danger' && inRabbitRange(player, rabbit)) {
        this.failed = true;
        return;
      }
    }

    let cleanUsed = false;
    for (const rabbit of [...this.activeRabbits]) {
      if (!this.activeRabbits.includes(rabbit)) continue;

      rabbit.remainingVisibleMs -= dt;
      if (rabbit.remainingVisibleMs <= 0) {
        this.hide(rabbit);
        continue;
      }

      const inRange = inRabbitRange(player, rabbit);
      if (!cleanUsed && tryClean(rabbit, inRange, cleanPressed, this.isCleaning)) {
        this.cleaningRemainingMs = CLEAN_DURATION_MS;
        cleanUsed = true;
      }

      if (rabbit.collectable && !this.isCleaning && inRange) {
        this.collect(rabbit);
      }
    }

    if (this.collected >= this.config.rabbitsRequired) return;
    this.refill(dt, player);
  }

  spawnAt(kind: SpawnRabbitKind, x: number, y: number): void {
    const tile = this.maze.worldToTile(x, y);
    this.placeRabbit(kind, tile.col, tile.row, x, y);
  }

  loadLevel(config: LevelConfig, maze: Maze = this.maze): void {
    this.config = config;
    this.maze = maze;
    this.reset();
  }

  reset(): void {
    this.collected = 0;
    this.failed = false;
    this.completed = false;
    this.lastNode = null;
    this.scoreRun.reset();
    this.activeRabbits = [];
    this.cleaningRemainingMs = 0;
    this.spawnWaitMs = this.config.spawnDelayMs;
  }

  private refill(dt: number, player: { x: number; y: number }): void {
    if (this.removedThisUpdate) return;
    if (!Number.isFinite(this.spawnWaitMs)) return;
    this.spawnWaitMs -= dt;
    if (this.spawnWaitMs > 0) return;

    const remainingCollectible = this.remainingCollectibleSlots();
    const dangerAllowed = (this.config.dangerProbability ?? 0) > 0;
    if (remainingCollectible <= 0 && !dangerAllowed) {
      this.spawnWaitMs = Number.POSITIVE_INFINITY;
      return;
    }

    const minActive = this.config.minActiveRabbits ?? 1;
    const maxActive = this.config.maxActiveRabbits;
    const target = rollActiveCount(minActive, maxActive, this.random);
    const slots = Math.max(0, target - this.activeRabbits.length);
    if (slots > 0) {
      this.spawnWave(slots, remainingCollectible, dangerAllowed, player);
    }

    const stillShort =
      this.activeRabbits.length < minActive &&
      (this.remainingCollectibleSlots() > 0 || dangerAllowed);
    this.spawnWaitMs = stillShort ? this.config.spawnDelayMs : Number.POSITIVE_INFINITY;
  }

  private remainingCollectibleSlots(): number {
    const collectibleActives = this.activeRabbits.filter(
      (rabbit) => rabbit.kind !== 'danger',
    ).length;
    return Math.max(0, this.config.rabbitsRequired - this.collected - collectibleActives);
  }

  private spawnWave(
    slots: number,
    remainingCollectible: number,
    dangerAllowed: boolean,
    player: { x: number; y: number },
  ): void {
    const kinds: SpawnRabbitKind[] = [];
    let collectibleLeft = remainingCollectible;
    for (let i = 0; i < slots; i += 1) {
      if (collectibleLeft <= 0) {
        if (!dangerAllowed) break;
        kinds.push('danger');
        continue;
      }
      const kind = pickRabbitKind(this.config, this.random);
      kinds.push(kind);
      if (kind !== 'danger') collectibleLeft -= 1;
    }

    if (remainingCollectible > 0 && remainingCollectible < slots) {
      let need = remainingCollectible - kinds.filter((kind) => kind !== 'danger').length;
      for (let i = kinds.length - 1; i >= 0 && need > 0; i -= 1) {
        if (kinds[i] !== 'danger') continue;
        kinds[i] = pickCollectibleKind(this.config, this.random);
        need -= 1;
      }
    }

    for (const kind of kinds) {
      if (!this.spawnOne(kind, player)) break;
    }
  }

  private spawnOne(kind: SpawnRabbitKind, player: { x: number; y: number }): boolean {
    const node = chooseSpawnNode({
      nodes: this.maze.spawnNodes,
      player: this.maze.worldToTile(player.x, player.y),
      lastNode: this.lastNode,
      occupied: this.activeRabbits.map((rabbit) => ({
        col: rabbit.col,
        row: rabbit.row,
      })),
      minTileDistance: minSpawnDistanceForKind(kind),
      random: this.random,
    });
    if (!node) return false;

    this.lastNode = node;
    const world = this.maze.tileToWorldCenter(node.col, node.row);
    this.placeRabbit(kind, node.col, node.row, world.x, world.y);
    return true;
  }

  private placeRabbit(
    kind: Exclude<RabbitKind, 'cleaned'>,
    col: number,
    row: number,
    x: number,
    y: number,
  ): void {
    this.activeRabbits.push(
      new Rabbit(this.nextId, kind, col, row, x, y, this.config.rabbitVisibleMs),
    );
    this.nextId += 1;
  }

  private collect(rabbit: Rabbit): void {
    if (rabbit.kind !== 'normal' && rabbit.kind !== 'cleaned') return;

    this.scoreRun.rescue(rabbit.kind, rabbit.remainingVisibleMs, rabbit.visibleDurationMs);
    this.collected += 1;
    this.remove(rabbit, true);
    if (this.collected >= this.config.rabbitsRequired) {
      this.scoreRun.complete();
      this.completed = true;
    }
  }

  private hide(rabbit: Rabbit): void {
    this.scoreRun.miss(rabbit.kind);
    this.remove(rabbit, false);
  }

  private remove(rabbit: Rabbit, collected: boolean): void {
    this.activeRabbits = this.activeRabbits.filter((item) => item.id !== rabbit.id);
    if (collected || rabbit.kind === 'cleaned') {
      this.cleaningRemainingMs = 0;
    }
    if (!this.completed && !this.failed) {
      this.spawnWaitMs = this.config.spawnDelayMs;
      this.removedThisUpdate = true;
    }
  }
}
