import type { BoardGameApp } from '../board/games';
import type { KeyValueStore } from '../board/storage';
import cardArt from './assets/card.svg';
import { advance, newRound, placeCritter, tap } from './logic';
import type { CritterKind, WhackEvent, WhackState } from './logic';
import { GardenView, gardenMarkup } from './render';
import { loadStats, recordRound } from './stats';

export type WhackView = 'menu' | 'playing' | 'paused' | 'done';

/** Sound/haptic cues the host wires to its audio system. All soft: this game never alarms. */
export interface WhackSounds {
  bonk(): void;
  hatBonk(): void;
  rabbit(): void;
  streak(): void;
  finish(): void;
}

export interface WhackDeps {
  /** The active player's Gopher Whack save (re-read on every use, so profile switches just work). */
  storage: () => KeyValueStore;
  sounds: WhackSounds;
  /** Randomness for spawns; defaults to Math.random. */
  rng?: () => number;
}

/** Longest frame step; after a stall the round moves on by this much, not by the whole gap. */
const MAX_STEP_MS = 250;
/** Step size for the test hook's `advance`. */
const HOOK_STEP_MS = 100;
/**
 * After a round ends the finish buttons ignore input this long, so a tap or a held Enter meant
 * for the garden can't land on PLAY AGAIN or BACK TO GAMES before the score is even seen.
 */
const FINISH_GRACE_MS = 700;

const MARKUP = `
  <section class="whack-menu">
    <button class="profile-chip board-back-chip whack-exit" type="button" data-whack-exit aria-label="Back to all games">
      <span class="profile-chip-name">◀ GAMES</span>
    </button>
    <div class="whack-card whack-menu-card">
      <img class="whack-menu-art" src="${cardArt}" alt="" />
      <h1 class="whack-title">GOPHER WHACK</h1>
      <p class="whack-copy">Tap the gophers as they pop up and leave the rabbits be. A <b>straw hat</b> is worth 3! Every 10 gophers earns a little extra daylight; every 3 rabbits lets a little slip away.</p>
      <p class="whack-best">Best score: <b data-whack-menu-best>0</b></p>
      <button class="whack-btn whack-btn-primary" type="button" data-whack-play>PLAY</button>
    </div>
  </section>
  <section class="whack-play">
    <header class="whack-hud">
      <button class="whack-hud-btn" type="button" data-whack-pause aria-label="Pause">⏸</button>
      <span class="whack-hud-item">SCORE <b data-whack-score>0</b></span>
    </header>
    <div class="whack-stage" data-whack-stage>
      <div class="whack-field">${gardenMarkup()}</div>
    </div>
  </section>
  <div class="whack-overlay whack-overlay-pause" role="dialog" aria-label="Paused">
    <div class="whack-card">
      <h2 class="whack-title">PAUSED</h2>
      <div class="whack-actions">
        <button class="whack-btn whack-btn-primary" type="button" data-whack-resume>RESUME</button>
        <button class="whack-btn" type="button" data-whack-menu>MENU</button>
      </div>
    </div>
  </div>
  <div class="whack-overlay whack-overlay-done" role="dialog" aria-labelledby="whack-done-title">
    <div class="whack-card">
      <p class="whack-new-best" data-whack-new-best hidden>New best!</p>
      <h2 class="whack-title" id="whack-done-title">LOVELY GARDENING!</h2>
      <p class="whack-copy">The sun has set on the garden.</p>
      <dl class="whack-stats">
        <div><dt>Score</dt><dd data-whack-done-score>0</dd></div>
      </dl>
      <p class="whack-line">Gophers bonked: <b data-whack-done-bonked>0</b></p>
      <p class="whack-line">Best: <b data-whack-done-best>0</b></p>
      <div class="whack-actions">
        <button class="whack-btn whack-btn-primary" type="button" data-whack-again>PLAY AGAIN</button>
        <button class="whack-btn" type="button" data-whack-games>BACK TO GAMES</button>
      </div>
    </div>
  </div>
`;

/** Gopher Whack: menu, the garden, pause and finish screens, all in one overlay. */
export class WhackApp implements BoardGameApp {
  readonly element: HTMLElement;
  private view: WhackView = 'menu';
  private state: WhackState = newRound();
  private exitHandler: (() => void) | null = null;
  private readonly garden: GardenView;
  private readonly rng: () => number;
  private frame = 0;
  private lastTime = 0;
  /** What had focus in the play area when the round paused, to hand focus back on resume. */
  private focusBeforePause: HTMLElement | null = null;
  /** Pending end of the finish screen's grace period; 0 when the buttons take input. */
  private settleTimer = 0;

  constructor(
    root: HTMLElement,
    private readonly deps: WhackDeps,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'whack-app';
    this.element.id = 'gopher-screen';
    this.element.innerHTML = MARKUP;
    this.setHidden(true);
    root.append(this.element);

    this.rng = deps.rng ?? Math.random;
    this.garden = new GardenView(this.q('[data-whack-stage]'));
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
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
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
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private bind(): void {
    this.q('[data-whack-exit]').addEventListener('click', () => this.exitHandler?.());
    this.q('[data-whack-games]').addEventListener('click', () => {
      if (!this.settleTimer) this.exitHandler?.();
    });
    this.q('[data-whack-play]').addEventListener('click', () => this.startRound());
    this.q('[data-whack-again]').addEventListener('click', () => {
      if (!this.settleTimer) this.startRound();
    });
    this.q('[data-whack-pause]').addEventListener('click', () => this.togglePause());
    this.q('[data-whack-resume]').addEventListener('click', () => this.resume());
    this.q('[data-whack-menu]').addEventListener('click', () => {
      this.showMenu();
      // The MENU button is now hidden; PLAY takes focus so Enter starts the next round.
      this.focus('[data-whack-play]');
    });
    for (const hole of this.element.querySelectorAll<HTMLElement>('[data-whack-hole]')) {
      const index = Number(hole.dataset.whackHole);
      hole.addEventListener('pointerdown', (event) => {
        // Only the main mouse button bonks; touch and pen always do.
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        this.tapHole(index);
      });
      // Keyboard activation only (detail 0): a pointer tap was already counted on pointerdown.
      hole.addEventListener('click', (event) => {
        if (event.detail === 0) this.tapHole(index);
      });
    }
  }

  private showMenu(): void {
    this.dropRound();
    this.setView('menu');
    this.text('[data-whack-menu-best]', loadStats(this.deps.storage()).best.toLocaleString());
  }

  private startRound(): void {
    this.state = newRound();
    this.garden.reset();
    this.syncScore();
    this.lastTime = performance.now();
    this.endSettle();
    this.setView('playing');
    // The button that started the round is now hidden; give keyboard players the first hole.
    this.focus('[data-whack-hole="0"]');
  }

  /** Forgets the current round without saving and clears the garden. */
  private dropRound(): void {
    this.endSettle();
    this.focusBeforePause = null;
    this.state = newRound();
    this.garden.reset();
    this.syncScore();
  }

  private tapHole(hole: number): void {
    if (this.view !== 'playing') return;
    this.handle(tap(this.state, hole));
    // Right away, not next frame: the sun moves with a bonus or penalty, and a round a penalty
    // just ended leaves a tidy garden behind the finish screen.
    this.garden.sync(this.state);
  }

  private togglePause(): void {
    if (this.view === 'playing') this.pause();
    else if (this.view === 'paused') this.resume();
  }

  private pause(): void {
    if (this.view !== 'playing') return;
    const active = document.activeElement;
    this.focusBeforePause =
      active instanceof HTMLElement && this.q('.whack-play').contains(active) ? active : null;
    this.setView('paused');
    // Move keyboard focus into the dialog, off the holes hidden behind it.
    this.focus('[data-whack-resume]');
  }

  private resume(): void {
    if (this.view !== 'paused') return;
    this.lastTime = performance.now();
    this.setView('playing');
    // Back to the hole (or pause button) the player was on, else the pause button.
    const target = this.focusBeforePause ?? this.q('[data-whack-pause]');
    this.focusBeforePause = null;
    target.focus({ preventScroll: true });
  }

  /** The one place round events land, from the frame loop, taps and the test hook. */
  private handle(events: WhackEvent[]): void {
    const { sounds } = this.deps;
    let finished = false;
    for (const event of events) {
      this.garden.play(event);
      if (event.type === 'bonk') sounds.bonk();
      else if (event.type === 'hat-bonk') sounds.hatBonk();
      else if (event.type === 'rabbit-tap') sounds.rabbit();
      else if (event.type === 'streak') sounds.streak();
      else if (event.type === 'finish') {
        sounds.finish();
        finished = true;
      }
    }
    this.syncScore();
    if (finished) this.showFinish();
  }

  private showFinish(): void {
    const { score, bonked } = this.state;
    const { stats, newBest } = recordRound(this.deps.storage(), { score, bonked });
    this.text('[data-whack-done-score]', score.toLocaleString());
    this.text('[data-whack-done-bonked]', bonked.toLocaleString());
    this.text('[data-whack-done-best]', stats.best.toLocaleString());
    this.q('[data-whack-new-best]').hidden = !(newBest && score > 0);
    this.setView('done');
    // The finish card lands right where the player was tapping, so its buttons wait a moment
    // (see FINISH_GRACE_MS) before taking taps, clicks or Enter, and fade in meanwhile.
    this.endSettle();
    this.q('.whack-overlay-done').classList.add('is-settling');
    this.settleTimer = window.setTimeout(() => {
      this.endSettle();
      // Focus PLAY AGAIN so Enter replays and Tab stays in the dialog's buttons.
      this.focus('[data-whack-again]');
    }, FINISH_GRACE_MS);
  }

  /** Ends the finish screen's grace period early or on time; safe to call at any point. */
  private endSettle(): void {
    window.clearTimeout(this.settleTimer);
    this.settleTimer = 0;
    this.q('.whack-overlay-done').classList.remove('is-settling');
  }

  private loop = (time: number): void => {
    // The frame's time can be a little before the performance.now() a start or resume took.
    const dt = Math.max(0, Math.min(MAX_STEP_MS, time - this.lastTime));
    this.lastTime = time;
    if (this.view === 'playing') {
      this.handle(advance(this.state, dt, this.rng));
      this.garden.sync(this.state);
    }
    this.frame = requestAnimationFrame(this.loop);
  };

  private syncScore(): void {
    this.text('[data-whack-score]', this.state.score.toLocaleString());
  }

  private setView(view: WhackView): void {
    this.view = view;
    this.element.dataset.view = view;
  }

  private setHidden(hidden: boolean): void {
    this.element.hidden = hidden;
    this.element.setAttribute('aria-hidden', String(hidden));
  }

  private onKey = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (this.view === 'playing' || this.view === 'paused') {
        event.preventDefault();
        this.togglePause();
      }
      return;
    }
    if (event.code === 'Enter' && this.view === 'done' && (this.settleTimer || event.repeat)) {
      // Still settling, or a held Enter from bonking: keep the finish screen up.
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

  private onBlur = (): void => this.pause();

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
    window.__gopherWhack = {
      getView: () => this.view,
      getState: () => ({
        score: this.state.score,
        bonked: this.state.bonked,
        rabbitTaps: this.state.rabbitTaps,
        streak: this.state.streak,
        elapsedMs: this.state.elapsedMs,
        roundMs: this.state.roundMs,
        done: this.state.done,
        critters: this.state.critters.map(({ hole, kind }) => ({ hole, kind })),
      }),
      spawn: (kind, hole) => {
        placeCritter(this.state, kind, hole);
        this.garden.sync(this.state);
      },
      advance: (ms) => {
        if (this.view !== 'playing') return;
        for (let left = ms; left > 0 && this.view === 'playing'; left -= HOOK_STEP_MS) {
          this.handle(advance(this.state, Math.min(HOOK_STEP_MS, left), this.rng));
        }
        this.garden.sync(this.state);
      },
    };
  }
}

declare global {
  interface Window {
    __gopherWhack?: {
      getView(): WhackView;
      getState(): {
        score: number;
        bonked: number;
        rabbitTaps: number;
        streak: number;
        elapsedMs: number;
        roundMs: number;
        done: boolean;
        critters: { hole: number; kind: CritterKind }[];
      };
      spawn(kind: CritterKind, hole: number): void;
      advance(ms: number): void;
    };
  }
}
