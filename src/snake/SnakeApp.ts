import type { BoardGameApp } from '../board/games';
import type { KeyValueStore } from '../board/storage';
import cardArt from './assets/card.svg';
import { GRID, newGame, step, tickMs, turn, type Dir, type Mode, type SnakeState } from './logic';
import { drawBoard } from './render';
import { loadSettings, loadStats, recordRun, saveSettings } from './stats';

export type SnakeView = 'menu' | 'ready' | 'playing' | 'paused' | 'over';

/** Sound/haptic cues the host wires to its audio system. All optional to honour. */
export interface SnakeSounds {
  eat(): void;
  bonusSpawn(): void;
  bonusEat(): void;
  die(): void;
}

export interface SnakeDeps {
  /** The active player's Snake save (re-read on every open, so profile switches just work). */
  storage: () => KeyValueStore;
  /** Device-wide Snake settings (last chosen mode). */
  device: KeyValueStore;
  sounds: SnakeSounds;
}

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

const DEATH_MS = 750;
const SWIPE_PX = 22;

const MARKUP = `
  <section class="snake-menu">
    <button class="profile-chip board-back-chip snake-exit" type="button" data-snake-exit aria-label="Back to all games">
      <span class="profile-chip-name">◀ GAMES</span>
    </button>
    <div class="snake-card snake-menu-card">
      <img class="snake-menu-art" src="${cardArt}" alt="" />
      <h1 class="snake-title">GARDEN SNAKE</h1>
      <p class="snake-copy">Munch apples to grow. Grab the <b>golden carrot</b> before it vanishes. Don’t bite your tail!</p>
      <div class="snake-modes" role="radiogroup" aria-label="Mode">
        <button type="button" role="radio" data-snake-mode="walls">FENCED<small>Walls end the run</small></button>
        <button type="button" role="radio" data-snake-mode="wrap">TUNNELS<small>Slip through the edges</small></button>
      </div>
      <p class="snake-best">Best score: <b data-snake-menu-best>0</b></p>
      <button class="snake-btn snake-btn-primary" type="button" data-snake-play>PLAY</button>
    </div>
  </section>
  <section class="snake-play">
    <header class="snake-hud">
      <button class="snake-hud-btn" type="button" data-snake-pause aria-label="Pause">⏸</button>
      <span class="snake-hud-item"><span class="snake-hud-apple" aria-hidden="true"></span><b data-snake-score>0</b></span>
      <span class="snake-hud-item">LEN <b data-snake-length>3</b></span>
      <span class="snake-hud-item">BEST <b data-snake-hud-best>0</b></span>
    </header>
    <div class="snake-stage" data-snake-stage>
      <div class="snake-board" data-snake-board>
        <canvas data-snake-canvas></canvas>
        <p class="snake-ready" data-snake-ready>Press an arrow key<br />or swipe to start</p>
      </div>
    </div>
    <div class="snake-pad" aria-label="Direction pad" data-quiet>
      <button class="snake-pad-btn snake-pad-up" type="button" data-snake-dir="up" aria-label="Up">▲</button>
      <button class="snake-pad-btn snake-pad-left" type="button" data-snake-dir="left" aria-label="Left">◀</button>
      <button class="snake-pad-btn snake-pad-right" type="button" data-snake-dir="right" aria-label="Right">▶</button>
      <button class="snake-pad-btn snake-pad-down" type="button" data-snake-dir="down" aria-label="Down">▼</button>
    </div>
  </section>
  <div class="snake-overlay snake-overlay-pause" role="dialog" aria-label="Paused">
    <div class="snake-card">
      <h2 class="snake-title">PAUSED</h2>
      <div class="snake-actions">
        <button class="snake-btn snake-btn-primary" type="button" data-snake-resume>RESUME</button>
        <button class="snake-btn" type="button" data-snake-restart>RESTART</button>
        <button class="snake-btn" type="button" data-snake-menu>MENU</button>
      </div>
    </div>
  </div>
  <div class="snake-overlay snake-overlay-over" role="dialog" aria-labelledby="snake-over-title">
    <div class="snake-card">
      <p class="snake-new-best" data-snake-new-best hidden>NEW BEST!</p>
      <h2 class="snake-title" id="snake-over-title" data-snake-over-title>BONK!</h2>
      <p class="snake-copy" data-snake-over-copy>You ran into the fence.</p>
      <dl class="snake-stats">
        <div><dt>Score</dt><dd data-snake-over-score>0</dd></div>
        <div><dt>Length</dt><dd data-snake-over-length>3</dd></div>
        <div><dt>Apples</dt><dd data-snake-over-apples>0</dd></div>
      </dl>
      <div class="snake-actions">
        <button class="snake-btn snake-btn-primary" type="button" data-snake-again>PLAY AGAIN</button>
        <button class="snake-btn" type="button" data-snake-menu>MENU</button>
      </div>
    </div>
  </div>
`;

/** Garden Snake: menu, play field, pause and game-over screens, all in one overlay. */
export class SnakeApp implements BoardGameApp {
  readonly element: HTMLElement;
  private view: SnakeView = 'menu';
  private mode: Mode;
  private state: SnakeState;
  private exitHandler: (() => void) | null = null;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly board: HTMLElement;
  private readonly stage: HTMLElement;
  private cell = 16;
  private frame = 0;
  private lastTime = 0;
  private acc = 0;
  private deathAt = 0;
  private swipe: { x: number; y: number; id: number } | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    root: HTMLElement,
    private readonly deps: SnakeDeps,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'snake-app';
    this.element.id = 'snake-screen';
    this.element.innerHTML = MARKUP;
    this.setHidden(true);
    root.append(this.element);

    this.canvas = this.q<HTMLCanvasElement>('[data-snake-canvas]');
    this.ctx = this.canvas.getContext('2d');
    this.board = this.q('[data-snake-board]');
    this.stage = this.q('[data-snake-stage]');
    this.mode = loadSettings(deps.device).mode;
    this.state = newGame(this.mode);
    this.bind();
    this.publishHooks();
  }

  onExit(handler: () => void): void {
    this.exitHandler = handler;
  }

  open(): void {
    this.setHidden(false);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.stage);
    this.showMenu();
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  close(): void {
    if (this.element.hidden) return;
    if (this.view === 'playing' || this.view === 'paused') this.finishRun();
    this.setHidden(true);
    cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private bind(): void {
    this.q('[data-snake-exit]').addEventListener('click', () => this.exitHandler?.());
    this.q('[data-snake-play]').addEventListener('click', () => this.startRun());
    this.q('[data-snake-again]').addEventListener('click', () => this.startRun());
    this.q('[data-snake-restart]').addEventListener('click', () => {
      this.finishRun();
      this.startRun();
    });
    this.q('[data-snake-resume]').addEventListener('click', () => this.resume());
    this.q('[data-snake-pause]').addEventListener('click', () => this.pause());
    for (const button of this.element.querySelectorAll('[data-snake-menu]')) {
      button.addEventListener('click', () => {
        if (this.view === 'paused') this.finishRun();
        this.showMenu();
      });
    }
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-snake-mode]')) {
      button.addEventListener('click', () => this.setMode(button.dataset.snakeMode as Mode));
    }
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-snake-dir]')) {
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        this.steer(button.dataset.snakeDir as Dir);
      });
    }
    this.stage.addEventListener('pointerdown', (event) => {
      this.swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });
    this.stage.addEventListener('pointermove', (event) => {
      if (!this.swipe || this.swipe.id !== event.pointerId) return;
      const dx = event.clientX - this.swipe.x;
      const dy = event.clientY - this.swipe.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
      this.steer(
        Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up',
      );
      // Keep tracking from here so one finger can chain several turns.
      this.swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });
    const endSwipe = () => {
      this.swipe = null;
    };
    this.stage.addEventListener('pointerup', endSwipe);
    this.stage.addEventListener('pointercancel', endSwipe);
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    saveSettings(this.deps.device, { mode });
    this.syncMenu();
  }

  private showMenu(): void {
    this.setView('menu');
    this.syncMenu();
  }

  private syncMenu(): void {
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-snake-mode]')) {
      const selected = button.dataset.snakeMode === this.mode;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-checked', String(selected));
    }
    const stats = loadStats(this.deps.storage());
    this.text('[data-snake-menu-best]', stats.best[this.mode].toLocaleString());
  }

  private startRun(): void {
    this.state = newGame(this.mode);
    this.acc = 0;
    this.deathAt = 0;
    this.text(
      '[data-snake-hud-best]',
      loadStats(this.deps.storage()).best[this.mode].toLocaleString(),
    );
    this.syncHud();
    this.setView('ready');
    this.resize();
  }

  /** Steering from keys, swipes or the pad. The first input of a run starts it. */
  private steer(dir: Dir): void {
    if (this.view === 'ready') {
      turn(this.state, dir);
      this.setView('playing');
      this.acc = 0;
      return;
    }
    if (this.view === 'playing' && this.state.alive) turn(this.state, dir);
  }

  private pause(): void {
    if (this.view !== 'playing' || !this.state.alive) return;
    this.setView('paused');
  }

  private resume(): void {
    if (this.view !== 'paused') return;
    this.acc = 0;
    this.setView('playing');
  }

  private tick(): void {
    const events = step(this.state);
    for (const event of events) {
      if (event === 'eat') this.deps.sounds.eat();
      if (event === 'bonus-spawn') this.deps.sounds.bonusSpawn();
      if (event === 'bonus-eat') this.deps.sounds.bonusEat();
      if (event === 'die') {
        this.deps.sounds.die();
        this.deathAt = performance.now();
      }
      if (event === 'win') this.deathAt = performance.now() - DEATH_MS;
    }
    this.syncHud();
  }

  /** Save the run (abandoned runs count too). Returns whether it set a new best. */
  private finishRun(): boolean {
    return recordRun(this.deps.storage(), {
      mode: this.mode,
      score: this.state.score,
      eaten: this.state.eaten,
      length: this.state.snake.length,
    }).newBest;
  }

  private showGameOver(): void {
    const newBest = this.finishRun();
    const s = this.state;
    const [title, copy] = s.won
      ? ['WHAT A SNAKE!', 'You filled the whole veggie patch.']
      : s.cause === 'wall'
        ? ['BONK!', 'You slithered straight into the fence.']
        : ['OUCH!', 'You took a bite of your own tail.'];
    this.text('[data-snake-over-title]', title);
    this.text('[data-snake-over-copy]', copy);
    this.text('[data-snake-over-score]', s.score.toLocaleString());
    this.text('[data-snake-over-length]', String(s.snake.length));
    this.text('[data-snake-over-apples]', String(s.eaten));
    this.q('[data-snake-new-best]').hidden = !(newBest && s.score > 0);
    this.setView('over');
  }

  private loop = (time: number): void => {
    const dt = Math.min(250, time - this.lastTime);
    this.lastTime = time;
    if (this.view === 'playing') {
      if (this.state.alive) {
        this.acc += dt;
        let guard = 0;
        while (this.acc >= tickMs(this.state) && this.state.alive && guard < 4) {
          this.acc -= tickMs(this.state);
          this.tick();
          guard += 1;
        }
      } else if (time - this.deathAt >= DEATH_MS) {
        this.showGameOver();
      }
    }
    this.draw(time);
    this.frame = requestAnimationFrame(this.loop);
  };

  private draw(now: number): void {
    if (!this.ctx || this.view === 'menu') return;
    const dpr = window.devicePixelRatio || 1;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hurt =
      !this.state.alive && !this.state.won && this.deathAt > 0
        ? Math.max(0, 1 - (now - this.deathAt) / DEATH_MS) || 0.01
        : 0;
    drawBoard(this.ctx, this.state, this.cell, { now, hurt });
  }

  private resize(): void {
    const rect = this.stage.getBoundingClientRect();
    // Leave room for the board's border and fence ring.
    const fit = Math.floor((Math.min(rect.width, rect.height) - 24) / GRID);
    this.cell = Math.max(8, fit);
    const size = this.cell * GRID;
    const dpr = window.devicePixelRatio || 1;
    this.board.style.width = `${size}px`;
    this.board.style.height = `${size}px`;
    this.canvas.width = Math.round(size * dpr);
    this.canvas.height = Math.round(size * dpr);
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;
  }

  private syncHud(): void {
    this.text('[data-snake-score]', this.state.score.toLocaleString());
    this.text('[data-snake-length]', String(this.state.snake.length));
  }

  private setView(view: SnakeView): void {
    this.view = view;
    this.element.dataset.view = view;
  }

  private setHidden(hidden: boolean): void {
    this.element.hidden = hidden;
    this.element.setAttribute('aria-hidden', String(hidden));
  }

  private onKey = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement) return;
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      this.steer(dir);
      return;
    }
    if (event.code === 'Space' || event.code === 'KeyP' || event.code === 'Escape') {
      if (this.view === 'playing') {
        event.preventDefault();
        this.pause();
      } else if (this.view === 'paused') {
        event.preventDefault();
        this.resume();
      } else if (this.view === 'ready' && event.code === 'Space') {
        event.preventDefault();
        this.steer(this.state.dir);
      }
      return;
    }
    if (event.code === 'Enter' && this.view === 'over') {
      event.preventDefault();
      this.startRun();
    }
  };

  private onBlur = (): void => this.pause();

  private onVisibility = (): void => {
    if (document.hidden) this.pause();
  };

  private q<T extends HTMLElement = HTMLElement>(selector: string): T {
    return this.element.querySelector(selector) as T;
  }

  private text(selector: string, value: string): void {
    this.q(selector).textContent = value;
  }

  private publishHooks(): void {
    window.__gardenSnake = {
      getView: () => this.view,
      getState: () => ({
        score: this.state.score,
        length: this.state.snake.length,
        eaten: this.state.eaten,
        alive: this.state.alive,
        mode: this.state.mode,
        dir: this.state.dir,
        head: { ...this.state.snake[0] },
      }),
      placeFood: (x, y) => {
        this.state.food = { x, y };
      },
      tick: () => this.tick(),
    };
  }
}

declare global {
  interface Window {
    __gardenSnake?: {
      getView: () => SnakeView;
      getState: () => {
        score: number;
        length: number;
        eaten: number;
        alive: boolean;
        mode: Mode;
        dir: Dir;
        head: { x: number; y: number };
      };
      placeFood: (x: number, y: number) => void;
      tick: () => void;
    };
  }
}
