import { progress, sunPosition } from './clock';
import type { RoundClock } from './clock';

/** Floats up in the sky when a time bonus lands. Never a countdown, just a little gift. */
export const TIME_BONUS_LABEL = '+5s ☀︎';

/** The sun's glide after a time bonus or penalty; matches the transition in timed.css. */
const SUN_GLIDE_MS = 600;
/** Fallback for a float whose animation never ends; longer than the animation. */
const EFFECT_MAX_MS = 1000;
/** Under reduced motion there is no animation, so effects clear sooner. */
const EFFECT_REDUCED_MS = 400;
const GLIDE_KEY = 'sky:is-drifting';

/** The sky strip with its sun, as an HTML string. Games size `.timed-sky` in their own CSS. */
export function skyMarkup(): string {
  return (
    '<div class="timed-sky" data-timed-sky>' +
    '<span class="timed-sun" data-timed-sun aria-hidden="true"></span>' +
    '</div>'
  );
}

/** Keeps the sky in step with a round's clock: the sun's arc, its glide and the bonus float. */
export class SkyView {
  private readonly sky: HTMLElement;
  /** Cleanups for effects still playing, keyed by the glide key or a float element. */
  private readonly effects = new Map<unknown, () => void>();
  /** Whether the current glide has its target yet; see `sync`. */
  private glideAimed = false;

  constructor(root: HTMLElement) {
    this.sky = root.querySelector<HTMLElement>('[data-timed-sky]')!;
    this.setSun(0);
  }

  /** Call every frame, and right after a bonus or penalty. */
  sync(clock: RoundClock): void {
    if (!this.sky.classList.contains('is-drifting')) {
      this.setSun(progress(clock));
    } else if (!this.glideAimed) {
      // Aim once at where the sun will be when the glide ends. Moving the target every frame
      // would restart the transition each time and the sun would barely move, then jump.
      this.glideAimed = true;
      this.setSun(progress({ elapsedMs: clock.elapsedMs + SUN_GLIDE_MS, roundMs: clock.roundMs }));
    }
  }

  /** A time bonus: "+5s ☀︎" floats up and the sun glides to its new place. */
  bonus(): void {
    this.float();
    this.glide();
  }

  /** A time penalty: the sun glides to its new place. */
  penalty(): void {
    this.glide();
  }

  /** Cancels any float or glide and puts the sun back at the start. */
  reset(): void {
    for (const finish of [...this.effects.values()]) finish();
    this.setSun(0);
  }

  private setSun(p: number): void {
    const { x, y } = sunPosition(p);
    this.sky.style.setProperty('--sun-x', x.toFixed(2));
    this.sky.style.setProperty('--sun-y', y.toFixed(2));
  }

  /** "+5s ☀︎" floating up inside the sky. */
  private float(): void {
    const pop = document.createElement('span');
    pop.className = 'timed-pop';
    pop.setAttribute('aria-hidden', 'true');
    pop.textContent = TIME_BONUS_LABEL;
    this.sky.append(pop);
    const finish = this.track(pop, () => pop.remove());
    pop.addEventListener('animationend', finish, { once: true });
  }

  /** Lets the sun glide, rather than jump, to where the changed round puts it. */
  private glide(): void {
    this.effects.get(GLIDE_KEY)?.();
    this.sky.classList.add('is-drifting');
    this.glideAimed = false;
    // Held a frame or so past the transition so it can finish before the class goes.
    this.track(GLIDE_KEY, () => this.sky.classList.remove('is-drifting'), SUN_GLIDE_MS + 50);
  }

  /**
   * Registers a one-shot effect's cleanup under `key`. The returned finisher runs it once, on
   * animationend, on reset, or after `holdMs` (shorter under reduced motion, which drops the
   * animation).
   */
  private track(key: unknown, cleanup: () => void, holdMs = EFFECT_MAX_MS): () => void {
    const finish = (): void => {
      if (this.effects.get(key) !== finish) return;
      this.effects.delete(key);
      window.clearTimeout(timer);
      cleanup();
    };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay = reduced ? Math.min(EFFECT_REDUCED_MS, holdMs) : holdMs;
    const timer = window.setTimeout(finish, delay);
    this.effects.set(key, finish);
    return finish;
  }
}
