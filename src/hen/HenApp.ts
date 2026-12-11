import type { BoardGameApp } from '../board/games';
import type { KeyValueStore } from '../board/storage';
import { SkyView } from '../timed/sky';
import cardArt from './assets/card.svg';
import { advance, aimAt, HENS, newRound, placeBasket, placeEgg, steer } from './logic';
import type { EggKind, HenEvent, HenState } from './logic';
import { YardView, yardMarkup } from './render';
import { loadStats, recordRound } from './stats';

export type HenView = 'menu' | 'playing' | 'paused' | 'done';

/** Sound/haptic cues the host wires to its audio system. All soft: this game never alarms. */
export interface HenSounds {
  cluck(): void;
  catch(): void;
  golden(): void;
  rotten(): void;
  finish(): void;
}

export interface HenDeps {
  /** The active player's Hen Catch save (re-read on every use, so profile switches just work). */
  storage: () => KeyValueStore;
  sounds: HenSounds;
  /** Randomness for clucks; defaults to Math.random. */
  rng?: () => number;
}

/** Page box of the yard's canvas in CSS pixels. */
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Longest frame step; after a stall the round moves on by this much, not by the whole gap. */
const MAX_STEP_MS = 250;
/** Step size for the test hook's `advance`. */
const HOOK_STEP_MS = 100;
/**
 * After a round ends the finish buttons ignore input this long, so a tap or a held Enter meant
 * for the yard can't land on PLAY AGAIN or BACK TO GAMES before the score is even seen.
 */
const FINISH_GRACE_MS = 700;

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const EGG_KINDS: readonly EggKind[] = ['brown', 'golden', 'rotten'];

const MARKUP = `
  <section class="hen-menu">
    <button class="profile-chip board-back-chip hen-exit" type="button" data-hen-exit aria-label="Back to all games">
      <span class="profile-chip-name">◀ GAMES</span>
    </button>
    <div class="hen-card hen-menu-card">
      <img class="hen-menu-art" src="${cardArt}" alt="" />
      <h1 class="hen-title">HEN CATCH</h1>
      <p class="hen-copy">Slide the basket to catch the eggs. A <b>golden egg</b> is worth 5! Let the green ones go: they're rotten. Every 10 eggs earns a little extra daylight; every 3 rotten ones lets a little slip away.</p>
      <p class="hen-best">Best score: <b data-hen-menu-best>0</b></p>
      <button class="hen-btn hen-btn-primary" type="button" data-hen-play>PLAY</button>
    </div>
  </section>
  <section class="hen-play">
    <header class="hen-hud">
      <button class="hen-hud-btn" type="button" data-hen-pause aria-label="Pause">⏸</button>
      <span class="hen-hud-item">SCORE <b data-hen-score>0</b></span>
    </header>
    <div class="hen-stage" data-hen-stage tabindex="0" role="application" aria-label="Hen yard. Move the basket with the arrow keys.">
      <div class="hen-field">${yardMarkup()}</div>
    </div>
  </section>
  <div class="hen-overlay hen-overlay-pause" role="dialog" aria-label="Paused">
    <div class="hen-card">
      <h2 class="hen-title">PAUSED</h2>
      <div class="hen-actions">
        <button class="hen-btn hen-btn-primary" type="button" data-hen-resume>RESUME</button>
        <button class="hen-btn" type="button" data-hen-menu>MENU</button>
      </div>
    </div>
  </div>
  <div class="hen-overlay hen-overlay-done" role="dialog" aria-labelledby="hen-done-title">
    <div class="hen-card">
      <p class="hen-new-best" data-hen-new-best hidden>New best!</p>
      <h2 class="hen-title" id="hen-done-title">LOVELY CATCHING!</h2>
      <p class="hen-copy">The hens are off to roost.</p>
      <dl class="hen-stats">
        <div><dt>Score</dt><dd data-hen-done-score>0</dd></div>
      </dl>
      <p class="hen-line">Eggs caught: <b data-hen-done-caught>0</b></p>
      <p class="hen-line">Best: <b data-hen-done-best>0</b></p>
      <div class="hen-actions">
        <button class="hen-btn hen-btn-primary" type="button" data-hen-again>PLAY AGAIN</button>
        <button class="hen-btn" type="button" data-hen-games>BACK TO GAMES</button>
      </div>
    </div>
  </div>
`;

/** Hen Catch: menu, the hen yard, pause and finish screens, all in one overlay. */
export class HenApp implements BoardGameApp {
  readonly element: HTMLElement;
  private view: HenView = 'menu';
  private state: HenState = newRound();
  private exitHandler: (() => void) | null = null;
  private readonly yard: YardView;
  private readonly sky: SkyView;
  private readonly stage: HTMLElement;
  private readonly yardEl: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly rng: () => number;
  private resizeObserver: ResizeObserver | null = null;
  /** The canvas's page box, cached on resize so input and frames never read layout. */
  private box: Box = { x: 0, y: 0, width: 0, height: 0 };
  private frame = 0;
  private lastTime = 0;
  /** Score last written to the HUD, so it is only touched when it changes. */
  private shownScore = -1;
  /** Arrow / A-D keys currently held. */
  private readonly held = new Set<string>();
  /** The touch or pen pointer that last went down in the yard and is still down. */
  private activePointer: number | null = null;
  /** What had focus in the play area when the round paused, to hand focus back on resume. */
  private focusBeforePause: HTMLElement | null = null;
  /** Pending end of the finish screen's grace period; 0 when the buttons take input. */
  private settleTimer = 0;

  constructor(
    root: HTMLElement,
    private readonly deps: HenDeps,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'hen-app';
    this.element.id = 'hen-screen';
    this.element.innerHTML = MARKUP;
    this.setHidden(true);
    root.append(this.element);

    this.rng = deps.rng ?? Math.random;
    this.stage = this.q('[data-hen-stage]');
    this.yardEl = this.q('[data-hen-yard]');
    this.canvas = this.q<HTMLCanvasElement>('[data-hen-canvas]');
    this.yard = new YardView(this.canvas);
    this.sky = new SkyView(this.stage);
    this.setView('menu');
    this.bind();
    this.publishHooks();
  }

  onExit(handler: () => void): void {
    this.exitHandler = handler;
  }

  open(): void {
    this.setHidden(false);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
    // The yard is capped and centred, so a width-only resize can move it without resizing it;
    // the stage always changes size then, so watching it too keeps the pointer box current.
    this.resizeObserver = new ResizeObserver(() => this.measure());
    this.resizeObserver.observe(this.yardEl);
    this.resizeObserver.observe(this.stage);
    this.showMenu();
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  close(): void {
    if (this.element.hidden) return;
    // A round in progress is dropped unsaved; only finished rounds count.
    this.dropRound();
    this.setView('menu');
    this.setHidden(true);
    cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private bind(): void {
    this.q('[data-hen-exit]').addEventListener('click', () => this.exitHandler?.());
    this.q('[data-hen-games]').addEventListener('click', () => {
      if (!this.settleTimer) this.exitHandler?.();
    });
    this.q('[data-hen-play]').addEventListener('click', () => this.startRound());
    this.q('[data-hen-again]').addEventListener('click', () => {
      if (!this.settleTimer) this.startRound();
    });
    this.q('[data-hen-pause]').addEventListener('click', () => this.togglePause());
    this.q('[data-hen-resume]').addEventListener('click', () => this.resume());
    this.q('[data-hen-menu]').addEventListener('click', () => {
      this.showMenu();
      // The MENU button is now hidden; PLAY takes focus so Enter starts the next round.
      this.focus('[data-hen-play]');
    });

    this.stage.addEventListener('pointerdown', (event) => {
      if (this.view !== 'playing') return;
      // Only the main mouse button moves the basket; touch and pen always do.
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      this.activePointer = event.pointerId;
      this.aim(event.clientX);
    });
    this.stage.addEventListener('pointermove', (event) => {
      if (this.view !== 'playing') return;
      // A mouse steers just by hovering; a finger or pen only while it is down.
      if (event.pointerType === 'mouse' || event.pointerId === this.activePointer) {
        this.aim(event.clientX);
      }
    });
    const lift = (event: PointerEvent): void => {
      if (event.pointerId === this.activePointer) this.activePointer = null;
    };
    this.stage.addEventListener('pointerup', lift);
    this.stage.addEventListener('pointercancel', lift);
  }

  /** Aims the basket at a page x, mapped across the yard's cached box. */
  private aim(clientX: number): void {
    if (this.box.width <= 0) return;
    aimAt(this.state, (clientX - this.box.x) / this.box.width);
  }

  /** Reads the yard's size once per resize: sets the canvas backing store and redraws. */
  private measure(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.box = { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    this.yard.resize(rect.width, rect.height, window.devicePixelRatio);
    // Resizing clears the canvas; repaint so a rotation on a still screen isn't left blank.
    this.yard.draw(this.state, performance.now());
  }

  private showMenu(): void {
    this.dropRound();
    this.setView('menu');
    this.text('[data-hen-menu-best]', loadStats(this.deps.storage()).best.toLocaleString());
  }

  private startRound(): void {
    this.state = newRound();
    this.yard.reset();
    this.sky.reset();
    this.releaseInput();
    this.syncScore();
    this.lastTime = performance.now();
    this.endSettle();
    this.setView('playing');
    this.sky.sync(this.state);
    this.yard.draw(this.state, this.lastTime);
    // The button that started the round is now hidden; the yard takes the keys.
    this.stage.focus({ preventScroll: true });
  }

  /** Forgets the current round without saving and clears the yard. */
  private dropRound(): void {
    this.endSettle();
    this.focusBeforePause = null;
    this.state = newRound();
    this.yard.reset();
    this.sky.reset();
    this.releaseInput();
    this.syncScore();
  }

  /** Lets go of held keys and pointers, so a missed keyup can't leave the basket sliding. */
  private releaseInput(): void {
    this.held.clear();
    this.activePointer = null;
    steer(this.state, 0);
  }

  private togglePause(): void {
    if (this.view === 'playing') this.pause();
    else if (this.view === 'paused') this.resume();
  }

  private pause(): void {
    if (this.view !== 'playing') return;
    this.releaseInput();
    const active = document.activeElement;
    this.focusBeforePause =
      active instanceof HTMLElement && this.q('.hen-play').contains(active) ? active : null;
    this.setView('paused');
    // Move keyboard focus into the dialog, off the yard hidden behind it.
    this.focus('[data-hen-resume]');
  }

  private resume(): void {
    if (this.view !== 'paused') return;
    this.lastTime = performance.now();
    this.setView('playing');
    // Back to where the player was in the play area, else the yard.
    const target = this.focusBeforePause ?? this.stage;
    this.focusBeforePause = null;
    target.focus({ preventScroll: true });
  }

  /** The one place round events land, from the frame loop and the test hook. */
  private handle(events: HenEvent[], now: number): void {
    const { sounds } = this.deps;
    let finished = false;
    for (const event of events) {
      this.yard.play(event, now);
      switch (event.type) {
        case 'cluck':
          sounds.cluck();
          break;
        case 'catch':
          sounds.catch();
          break;
        case 'golden-catch':
          sounds.golden();
          break;
        case 'rotten-catch':
          sounds.rotten();
          break;
        case 'time-bonus':
          this.sky.bonus();
          break;
        case 'time-penalty':
          this.sky.penalty();
          break;
        case 'finish':
          sounds.finish();
          finished = true;
          break;
        default:
          break;
      }
    }
    this.syncScore();
    if (finished) this.showFinish();
  }

  private showFinish(): void {
    const { score, caught } = this.state;
    const { stats, newBest } = recordRound(this.deps.storage(), { score, caught });
    this.releaseInput();
    this.text('[data-hen-done-score]', score.toLocaleString());
    this.text('[data-hen-done-caught]', caught.toLocaleString());
    this.text('[data-hen-done-best]', stats.best.toLocaleString());
    this.q('[data-hen-new-best]').hidden = !(newBest && score > 0);
    this.setView('done');
    // The finish card lands right where the player was catching, so its buttons wait a moment
    // (see FINISH_GRACE_MS) before taking taps, clicks or Enter, and fade in meanwhile.
    this.endSettle();
    this.q('.hen-overlay-done').classList.add('is-settling');
    this.settleTimer = window.setTimeout(() => {
      this.endSettle();
      // Focus PLAY AGAIN so Enter replays and Tab stays in the dialog's buttons.
      this.focus('[data-hen-again]');
    }, FINISH_GRACE_MS);
  }

  /** Ends the finish screen's grace period early or on time; safe to call at any point. */
  private endSettle(): void {
    window.clearTimeout(this.settleTimer);
    this.settleTimer = 0;
    this.q('.hen-overlay-done').classList.remove('is-settling');
  }

  private loop = (time: number): void => {
    // The frame's time can be a little before the performance.now() a start or resume took.
    const dt = Math.max(0, Math.min(MAX_STEP_MS, time - this.lastTime));
    this.lastTime = time;
    if (this.view === 'playing') {
      this.handle(advance(this.state, dt, this.rng), time);
      this.sky.sync(this.state);
      this.yard.draw(this.state, time);
    }
    this.frame = requestAnimationFrame(this.loop);
  };

  /** Redraws the sky and yard right away, for changes made outside the frame loop. */
  private paint(): void {
    this.sky.sync(this.state);
    this.yard.draw(this.state, performance.now());
  }

  private syncScore(): void {
    if (this.state.score === this.shownScore) return;
    this.shownScore = this.state.score;
    this.text('[data-hen-score]', this.state.score.toLocaleString());
  }

  private setView(view: HenView): void {
    this.view = view;
    this.element.dataset.view = view;
  }

  private setHidden(hidden: boolean): void {
    this.element.hidden = hidden;
    this.element.setAttribute('aria-hidden', String(hidden));
  }

  /** Arrow keys / A-D: the basket slides while one is held. */
  private steerFromKeys(): void {
    let left = 0;
    let right = 0;
    for (const code of this.held) {
      if (LEFT_KEYS.has(code)) left = 1;
      if (RIGHT_KEYS.has(code)) right = 1;
    }
    steer(this.state, (right - left) as -1 | 0 | 1);
  }

  private onKey = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement) return;
    if (LEFT_KEYS.has(event.code) || RIGHT_KEYS.has(event.code)) {
      if (this.view !== 'playing') return;
      event.preventDefault();
      if (!this.held.has(event.code)) {
        this.held.add(event.code);
        this.steerFromKeys();
      }
      return;
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (this.view === 'playing' || this.view === 'paused') {
        event.preventDefault();
        this.togglePause();
      }
      return;
    }
    if (event.code === 'Enter' && this.view === 'done' && (this.settleTimer || event.repeat)) {
      // Still settling, or a held Enter: keep the finish screen up.
      event.preventDefault();
      return;
    }
    // A focused button handles its own Enter; don't also start a round underneath it.
    if (
      event.code === 'Enter' &&
      this.view === 'done' &&
      !(event.target instanceof HTMLButtonElement)
    ) {
      event.preventDefault();
      this.startRound();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (!this.held.delete(event.code)) return;
    if (this.view === 'playing') this.steerFromKeys();
  };

  private onBlur = (): void => {
    this.releaseInput();
    this.pause();
  };

  private onVisibility = (): void => {
    if (document.hidden) this.pause();
  };

  private q<T extends HTMLElement = HTMLElement>(selector: string): T {
    return this.element.querySelector(selector) as T;
  }

  private focus(selector: string): void {
    this.q(selector).focus({ preventScroll: true });
  }

  private text(selector: string, value: string): void {
    this.q(selector).textContent = value;
  }

  private publishHooks(): void {
    window.__henCatch = {
      getView: () => this.view,
      getState: () => ({
        score: this.state.score,
        caught: this.state.caught,
        rottenCaught: this.state.rottenCaught,
        elapsedMs: this.state.elapsedMs,
        roundMs: this.state.roundMs,
        done: this.state.done,
        basketX: this.state.basketX,
        targetX: this.state.targetX,
        eggs: this.state.eggs.map(({ hen, kind, y }) => ({ hen, kind, y })),
        clucks: this.state.clucks.map(({ hen }) => hen),
      }),
      quiet: () => {
        // No hen clucks again this round: the spawn countdown never reaches zero.
        this.state.spawnInMs = Number.POSITIVE_INFINITY;
        this.state.clucks = [];
        this.state.eggs = [];
        this.paint();
      },
      drop: (kind, hen, y = 0) => {
        if (this.state.done || !EGG_KINDS.includes(kind)) return;
        if (!Number.isInteger(hen) || hen < 0 || hen >= HENS || !Number.isFinite(y)) return;
        placeEgg(this.state, kind, hen, Math.min(1, Math.max(0, y)));
        this.paint();
      },
      moveBasket: (x) => {
        if (this.state.done || !Number.isFinite(x)) return;
        placeBasket(this.state, x);
        this.paint();
      },
      advance: (ms) => {
        if (this.view !== 'playing') return;
        for (let left = ms; left > 0 && this.view === 'playing'; left -= HOOK_STEP_MS) {
          const now = performance.now();
          this.handle(advance(this.state, Math.min(HOOK_STEP_MS, left), this.rng), now);
        }
        this.paint();
      },
      getLayout: () => {
        // Test-only: measure now, in case a resize has not been observed yet.
        this.measure();
        const m = this.yard.metrics();
        return { yard: { ...this.box }, basketWidth: m.basketW, eggHeight: m.eggH };
      },
    };
  }
}

declare global {
  interface Window {
    __henCatch?: {
      getView(): HenView;
      getState(): {
        score: number;
        caught: number;
        rottenCaught: number;
        elapsedMs: number;
        roundMs: number;
        done: boolean;
        basketX: number;
        targetX: number | null;
        eggs: { hen: number; kind: EggKind; y: number }[];
        /** Hens about to drop. */
        clucks: number[];
      };
      /** Stops the hens' own drops and clears the air, so only eggs from `drop` exist. */
      quiet(): void;
      drop(kind: EggKind, hen: number, y?: number): void;
      /** Snaps, no glide. */
      moveBasket(x: number): void;
      /** Only while playing; 100 ms steps. */
      advance(ms: number): void;
      /** CSS pixels: the yard's page box and the drawn basket and egg sizes. */
      getLayout(): {
        yard: { x: number; y: number; width: number; height: number };
        basketWidth: number;
        eggHeight: number;
      };
    };
  }
}
