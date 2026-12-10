import type { LevelConfig } from '../config/levels';
import type { Player } from '../entities/Player';
import type { InputManager } from '../input/InputManager';
import { corridorDashDestination } from '../maze/dash';
import type { Maze } from '../maze/Maze';
import { getMaze } from '../maze/registry';
import type { RabbitManager } from '../rabbits/RabbitManager';

export class GameplayController {
  private carriedScore = 0;
  private levelConfig: LevelConfig;
  private paused = false;
  private currentMaze: Maze;

  constructor(
    readonly player: Player,
    readonly rabbits: RabbitManager,
    maze: Maze,
    private readonly input: InputManager,
    levelConfig: LevelConfig,
  ) {
    this.levelConfig = levelConfig;
    this.currentMaze = maze;
  }

  get maze(): Maze {
    return this.currentMaze;
  }

  get score(): number {
    return this.carriedScore + this.rabbits.score;
  }

  get level(): number {
    return this.levelConfig.level;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get isFrozen(): boolean {
    return this.paused || this.rabbits.isGameOver || this.rabbits.isComplete;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  update(dtSeconds: number): { cleanPressed: boolean } {
    const dt = Math.min(Math.max(dtSeconds, 0), 0.05);
    const cleanPressed = this.input.consumeCleanPressed();
    const dash = this.input.consumeDash();
    if (this.isFrozen) {
      return { cleanPressed: false };
    }

    if (cleanPressed) {
      this.player.cancelDash();
    } else if (dash) {
      const destination = corridorDashDestination(this.maze, this.player, dash);
      if (destination) this.player.beginDash(destination, dash);
    }

    this.rabbits.update(dt * 1000, this.player, cleanPressed);
    if (!this.rabbits.isCleaning && !this.isFrozen) {
      this.player.update(dt, this.input, this.maze);
    }
    return { cleanPressed };
  }

  restart(): void {
    this.startLevel(this.levelConfig);
  }

  advance(next: LevelConfig): void {
    this.carriedScore += this.rabbits.score;
    this.startLevel(next);
  }

  startLevel(config: LevelConfig): void {
    this.paused = false;
    this.levelConfig = config;
    this.currentMaze = getMaze(config.mazeId);
    this.player.speed = config.playerSpeed;
    this.player.cancelDash();
    const start = this.maze.playerStartWorld();
    this.player.x = start.x;
    this.player.y = start.y;
    this.rabbits.loadLevel(config, this.currentMaze);
  }
}
