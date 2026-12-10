import Phaser from 'phaser';
import type { AudioBus } from '../audio/AudioBus';
import { LOGICAL_SIZE, PLAYER_RADIUS } from '../config/constants';
import { LEVELS, getLevelConfig } from '../config/levels';
import { Player } from '../entities/Player';
import { GameplayController } from '../gameplay/GameplayController';
import type { InputManager } from '../input/InputManager';
import { getMaze } from '../maze/registry';
import type { Maze } from '../maze/Maze';
import type { ProgressionStore } from '../progress/ProgressionStore';
import { resolveStartLevel } from '../progress/startLevel';
import { RabbitManager } from '../rabbits/RabbitManager';
import type { SpawnRabbitKind } from '../rabbits/kind';
import { setGameTestHooks } from '../testHooks';
import type { GameOverView } from '../ui/GameOverView';
import type { HudView } from '../ui/HudView';
import type { LevelCompleteView } from '../ui/LevelCompleteView';
import { FxView } from '../views/FxView';
import { MazeView } from '../views/MazeView';
import { PlayerView } from '../views/PlayerView';
import { RabbitView } from '../views/RabbitView';
import {
  diffPresentationCues,
  emptySnapshot,
  fxBudget,
  playerPose,
  shouldPlayFootstep,
  type PresentationSnapshot,
} from '../views/presentation';

export class GameScene extends Phaser.Scene {
  private maze!: Maze;
  private mazeView!: MazeView;
  private player!: Player;
  private playerView!: PlayerView;
  private rabbitView!: RabbitView;
  private fxView!: FxView;
  private gameplay!: GameplayController;
  private rabbits!: RabbitManager;
  private inputManager!: InputManager;
  private hudView: HudView | undefined;
  private gameOverView: GameOverView | undefined;
  private levelCompleteView: LevelCompleteView | undefined;
  private progress: ProgressionStore | undefined;
  private audio: AudioBus | undefined;
  private completeRecorded = false;
  private snapshot = emptySnapshot();
  private footstepMs = 0;

  constructor() {
    super('GameScene');
  }

  create(): void {
    this.inputManager = this.registry.get('inputManager') as InputManager;
    this.hudView = this.registry.get('hudView') as HudView | undefined;
    this.gameOverView = this.registry.get('gameOverView') as GameOverView | undefined;
    this.levelCompleteView = this.registry.get('levelCompleteView') as
      LevelCompleteView | undefined;
    this.progress = this.registry.get('progress') as ProgressionStore | undefined;
    this.audio = this.registry.get('audio') as AudioBus | undefined;
    const level = resolvePlayLevel(this, this.progress);
    this.maze = getMaze(level.mazeId);
    this.mazeView = new MazeView(this, this.maze);

    const start = this.maze.playerStartWorld();
    this.player = new Player(start.x, start.y, PLAYER_RADIUS, level.playerSpeed);
    this.playerView = new PlayerView(this, this.player);
    this.rabbits = new RabbitManager(this.maze, level);
    this.gameplay = new GameplayController(
      this.player,
      this.rabbits,
      this.maze,
      this.inputManager,
      level,
    );
    this.rabbitView = new RabbitView(this);
    this.fxView = new FxView(this);
    this.snapshot = emptySnapshot();
    this.completeRecorded = false;
    this.applyWorldArt();
    this.syncHud();
    this.gameOverView?.hide();
    this.levelCompleteView?.hide();
    this.gameOverView?.onRetry(() => this.retryLevel());
    this.levelCompleteView?.onContinue(() => this.continueFromComplete());
    this.audio?.startMusic();
    this.bindTestHooks();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.audio?.stopMusic();
      setGameTestHooks({
        ready: false,
        getPlayerPosition: () => ({ x: 0, y: 0 }),
        getInput: () => this.inputManager.snapshot(),
        consumeCleanPressed: () => false,
        getPaused: () => false,
      });
    });
  }

  setPaused(paused: boolean): void {
    if (paused) this.gameplay.pause();
    else this.gameplay.resume();
  }

  isPaused(): boolean {
    return this.gameplay.isPaused;
  }

  canPause(): boolean {
    return !this.rabbits.isGameOver && !this.rabbits.isComplete;
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const { cleanPressed } = this.gameplay.update(dt);
    const frozen = this.gameplay.isFrozen;
    const direction = this.inputManager.getDirection();
    const moving = !frozen && (this.player.isDashing || direction.x !== 0 || direction.y !== 0);
    const pose = playerPose({
      moving,
      cleaning: this.rabbits.isCleaning,
      gameOver: this.rabbits.isGameOver,
      complete: this.rabbits.isComplete,
    });

    if (cleanPressed && !frozen) {
      this.playerView.flashClean();
      this.audio?.playSfx('towel');
    }

    const next = this.readSnapshot();
    const cues = diffPresentationCues(this.snapshot, next);
    this.snapshot = next;
    this.audio?.handleCues(cues);
    const fxFrozen = frozen && !this.rabbits.isComplete;
    this.fxView.handle(cues, this.worldName(), fxFrozen, currentFxBudget());
    this.fxView.setFrozen(fxFrozen);

    if (moving) {
      if (shouldPlayFootstep(this.footstepMs, true, frozen)) {
        this.audio?.playSfx('footstep');
        this.footstepMs = 0;
      }
      this.footstepMs += delta;
    } else {
      this.footstepMs = 0;
    }

    this.playerView.sync(
      this.player,
      pose,
      direction.x,
      frozen,
      this.rabbits.isComplete && this.gameplay.level >= LEVELS.length,
    );
    this.rabbitView.sync(this.rabbits.actives, frozen, delta, cues);
    this.syncHud();
    if (this.rabbits.isGameOver && this.rabbits.gameOver) {
      this.gameOverView?.show({
        ...this.rabbits.gameOver,
        score: this.gameplay.score,
      });
    }
    if (this.rabbits.isComplete) {
      this.recordCompletionOnce();
      this.levelCompleteView?.show({
        level: this.gameplay.level,
        collected: this.rabbits.collected,
        required: this.rabbits.required,
        score: this.gameplay.score,
        isFinal: this.gameplay.level >= LEVELS.length,
        bestTimeMs: this.progress?.bestTimeMs(this.gameplay.level),
      });
    }
  }

  private continueFromComplete(): void {
    if (this.gameplay.level >= LEVELS.length) {
      this.retryLevel();
      return;
    }
    this.gameplay.advance(getLevelConfig(this.gameplay.level + 1));
    this.completeRecorded = false;
    this.audio?.startMusic();
    this.refreshOverlays();
  }

  private retryLevel(): void {
    this.gameplay.restart();
    this.completeRecorded = false;
    this.audio?.startMusic();
    this.refreshOverlays();
  }

  private recordCompletionOnce(): void {
    if (this.completeRecorded) return;
    this.completeRecorded = true;
    this.progress?.recordCompletion(
      this.gameplay.level,
      this.rabbits.score,
      this.rabbits.elapsedMs,
      this.gameplay.score,
    );
  }

  private refreshOverlays(): void {
    this.gameOverView?.hide();
    this.levelCompleteView?.hide();
    this.snapshot = emptySnapshot();
    this.applyWorldArt();
    this.playerView.sync(
      this.player,
      'idle',
      this.inputManager.getDirection().x,
      this.gameplay.isFrozen,
    );
    this.rabbitView.reset();
    this.rabbitView.sync(this.rabbits.actives, this.gameplay.isFrozen, 0);
    this.syncHud();
  }

  private applyWorldArt(): void {
    this.maze = this.gameplay.maze;
    this.mazeView.setMaze(this.maze);
    const world = this.worldName();
    this.mazeView.applyTheme(world);
    this.fxView.applyTheme(world, this.gameplay.isFrozen);
  }

  private worldName(): string {
    return getLevelConfig(this.gameplay.level).world;
  }

  private readSnapshot(): PresentationSnapshot {
    return {
      rabbits: this.rabbits.actives.map((rabbit) => ({
        id: rabbit.id,
        kind: rabbit.kind,
        x: rabbit.x,
        y: rabbit.y,
        urgent: rabbit.urgent,
      })),
      collected: this.rabbits.collected,
      isGameOver: this.rabbits.isGameOver,
      isComplete: this.rabbits.isComplete,
      isFinale: this.rabbits.isComplete && this.gameplay.level >= LEVELS.length,
    };
  }

  private syncHud(): void {
    this.hudView?.setLevel(this.gameplay.level);
    this.hudView?.setBasket(this.rabbits.collected, this.rabbits.required);
    this.hudView?.setScore(this.gameplay.score);
  }

  private bindTestHooks(): void {
    setGameTestHooks({
      ready: true,
      getPlayerPosition: () => ({ x: this.player.x, y: this.player.y }),
      getInput: () => this.inputManager.snapshot(),
      consumeCleanPressed: () => this.inputManager.consumeCleanPressed(),
      getBasket: () => ({
        collected: this.rabbits.collected,
        required: this.rabbits.required,
      }),
      getRabbits: () =>
        this.rabbits.actives.map((rabbit) => ({
          kind: rabbit.kind,
          x: rabbit.x,
          y: rabbit.y,
          remainingVisibleMs: rabbit.remainingVisibleMs,
        })),
      setPlayerPosition: (x, y) => {
        this.player.x = x;
        this.player.y = y;
      },
      spawnRabbit: (kind: SpawnRabbitKind, x, y) => {
        this.rabbits.spawnAt(kind, x, y);
      },
      getGameOver: () => this.rabbits.isGameOver,
      restartLevel: () => this.retryLevel(),
      getScore: () => this.gameplay.score,
      getLevel: () => this.gameplay.level,
      getComplete: () => this.rabbits.isComplete,
      getHighestUnlocked: () => this.progress?.highestUnlockedLevel ?? 1,
      getPaused: () => this.gameplay.isPaused,
      getWorld: () => this.worldName(),
      getRabbitVisuals: () => this.rabbitView.visualCount(),
      setRabbitTimers: (remainingVisibleMs) => {
        for (const rabbit of this.rabbits.actives) {
          rabbit.remainingVisibleMs = remainingVisibleMs;
        }
      },
      getAudioUnlocked: () => this.audio?.isUnlocked() ?? false,
      getFxBudget: () => currentFxBudget(),
    });
  }
}

function resolvePlayLevel(scene: GameScene, progress: ProgressionStore | undefined) {
  const requested = scene.registry.get('playLevel');
  if (typeof requested === 'number' && Number.isFinite(requested)) {
    return getLevelConfig(requested);
  }
  const search = typeof window === 'undefined' ? '' : window.location.search;
  const unlocked = progress?.highestUnlockedLevel ?? 1;
  return getLevelConfig(resolveStartLevel(unlocked, search));
}

function currentFxBudget() {
  const maze = document.getElementById('maze-stage')?.clientWidth ?? LOGICAL_SIZE;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return fxBudget(maze, reduced);
}
