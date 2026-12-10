import { HOLES, progress } from './logic';
import type { CritterKind, WhackEvent, WhackState } from './logic';

const SVG_OPEN =
  '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">';

/** Brown gopher with buck teeth; the body runs off the bottom so it can rise out of the hole. */
const GOPHER_BODY =
  '<ellipse cx="27" cy="31" rx="9" ry="8" fill="#8a5a34"/>' +
  '<ellipse cx="73" cy="31" rx="9" ry="8" fill="#8a5a34"/>' +
  '<ellipse cx="27" cy="31" rx="4.5" ry="4" fill="#e0a98a"/>' +
  '<ellipse cx="73" cy="31" rx="4.5" ry="4" fill="#e0a98a"/>' +
  '<path d="M18 100V52C18 31 33 21 50 21S82 31 82 52V100Z" fill="#a8703f" stroke="#5c301c" stroke-width="2.5"/>' +
  '<ellipse cx="50" cy="80" rx="22" ry="22" fill="#e7c79a"/>' +
  '<circle cx="38" cy="44" r="4.5" fill="#24160d"/>' +
  '<circle cx="62" cy="44" r="4.5" fill="#24160d"/>' +
  '<circle cx="39.5" cy="42.5" r="1.5" fill="#fff"/>' +
  '<circle cx="63.5" cy="42.5" r="1.5" fill="#fff"/>' +
  '<circle cx="31" cy="56" r="5" fill="#f0a682" opacity="0.55"/>' +
  '<circle cx="69" cy="56" r="5" fill="#f0a682" opacity="0.55"/>' +
  '<ellipse cx="50" cy="58" rx="12" ry="8" fill="#f2dcb8"/>' +
  '<ellipse cx="50" cy="53" rx="5" ry="3.5" fill="#4a2a18"/>' +
  '<rect x="45.5" y="62" width="9" height="8" rx="1.5" fill="#fff" stroke="#3d2114" stroke-width="1.5"/>' +
  '<path d="M50 62V70" stroke="#3d2114" stroke-width="1.2"/>';

/** Straw hat with a green band, worn by the bonus gopher. */
const STRAW_HAT =
  '<ellipse cx="50" cy="25" rx="36" ry="8" fill="#f2cf6b" stroke="#a8741f" stroke-width="2.5"/>' +
  '<path d="M31 25C31 7 69 7 69 25Z" fill="#f7d977" stroke="#a8741f" stroke-width="2.5"/>' +
  '<path d="M32 20.5Q50 24 68 20.5L68.6 23.5Q50 27 31.4 23.5Z" fill="#5aae3c"/>';

/** Soft white rabbit with long ears: the one to leave alone. */
const RABBIT =
  '<ellipse cx="37" cy="24" rx="7.5" ry="21" fill="#f4efe6" stroke="#b9a993" stroke-width="2.5"/>' +
  '<ellipse cx="63" cy="24" rx="7.5" ry="21" fill="#f4efe6" stroke="#b9a993" stroke-width="2.5"/>' +
  '<ellipse cx="37" cy="26" rx="3.5" ry="15" fill="#f4b6c2"/>' +
  '<ellipse cx="63" cy="26" rx="3.5" ry="15" fill="#f4b6c2"/>' +
  '<path d="M20 100V62C20 44 33 36 50 36S80 44 80 62V100Z" fill="#f4efe6" stroke="#b9a993" stroke-width="2.5"/>' +
  '<ellipse cx="50" cy="86" rx="18" ry="16" fill="#fffaf0"/>' +
  '<circle cx="39" cy="56" r="4" fill="#24160d"/>' +
  '<circle cx="61" cy="56" r="4" fill="#24160d"/>' +
  '<circle cx="40.3" cy="54.7" r="1.3" fill="#fff"/>' +
  '<circle cx="62.3" cy="54.7" r="1.3" fill="#fff"/>' +
  '<circle cx="32" cy="66" r="4.5" fill="#f4b6c2" opacity="0.7"/>' +
  '<circle cx="68" cy="66" r="4.5" fill="#f4b6c2" opacity="0.7"/>' +
  '<path d="M46.5 63H53.5L50 67Z" fill="#e58fa3"/>' +
  '<path d="M50 67V70M50 70Q47 73 44 71M50 70Q53 73 56 71" fill="none" stroke="#8a7a66" stroke-width="1.5" stroke-linecap="round"/>' +
  '<path d="M40 66H28M40 69L29 72M60 66H72M60 69L71 72" stroke="#b9a993" stroke-width="1.2" stroke-linecap="round"/>';

const CRITTER_ART: Record<CritterKind, string> = {
  gopher: GOPHER_BODY,
  hat: GOPHER_BODY + STRAW_HAT,
  rabbit: RABBIT,
};

/** Floats up in the sky when a time bonus lands. Never a countdown, just a little gift. */
export const TIME_BONUS_LABEL = '+5s ☀︎';

/** The sun's glide after a time bonus or penalty; matches the transition in gopher.css. */
const SUN_GLIDE_MS = 600;
/** Fallback for effects whose animation never ends; longer than every effect animation. */
const EFFECT_MAX_MS = 1000;
/** Under reduced motion there is no animation, so a reaction just holds the critter up briefly. */
const EFFECT_REDUCED_MS = 400;
/** Reactions hold the tapped critter above the lip until they finish (see gopher.css). */
const REACTIONS = ['is-bonked', 'is-offended'];

/** Inline SVG for one critter; viewBox "0 0 100 100", no ids, so it can repeat nine times. */
export function critterSvg(kind: CritterKind): string {
  return `${SVG_OPEN}${CRITTER_ART[kind]}</svg>`;
}

/** Sun position for round progress 0..1: x is percent across the sky, y is percent above the horizon. */
export function sunPosition(p: number): { x: number; y: number } {
  const t = Math.min(1, Math.max(0, p));
  return { x: t * 100, y: Math.sin(Math.PI * t) * 100 };
}

/** The sky strip and the nine holes, as an HTML string. */
export function gardenMarkup(): string {
  const holes = Array.from(
    { length: HOLES },
    (_, i) =>
      `<button class="whack-hole" type="button" data-whack-hole="${i}" aria-label="Hole ${i + 1}">` +
      '<span class="whack-critter" data-whack-critter aria-hidden="true"></span>' +
      '<span class="whack-mound" aria-hidden="true"></span>' +
      '</button>',
  ).join('');
  return (
    '<div class="whack-sky" data-whack-sky>' +
    '<span class="whack-sun" data-whack-sun aria-hidden="true"></span>' +
    '</div>' +
    `<div class="whack-grid" data-whack-grid>${holes}</div>`
  );
}

/** Keeps the garden DOM in step with a round: critters, the sun and little reactions. */
export class GardenView {
  private readonly sky: HTMLElement;
  private readonly holes: HTMLElement[];
  private readonly critters: HTMLElement[];
  private readonly shown: (CritterKind | null)[];
  /** Cleanups for effects still playing, keyed by hole and class, the sky's drift, or a pop element. */
  private readonly effects = new Map<unknown, () => void>();
  /** Whether the current glide has its target yet; see `sync`. */
  private glideAimed = false;

  constructor(root: HTMLElement) {
    this.sky = root.querySelector<HTMLElement>('[data-whack-sky]')!;
    this.holes = Array.from(root.querySelectorAll<HTMLElement>('[data-whack-hole]'));
    this.critters = this.holes.map(
      (hole) => hole.querySelector<HTMLElement>('[data-whack-critter]')!,
    );
    this.shown = this.holes.map(() => null);
    this.setSun(0);
  }

  sync(state: WhackState): void {
    const up = new Map(state.critters.map((c) => [c.hole, c.kind]));
    this.holes.forEach((hole, i) => {
      const kind = up.get(i);
      if (!kind) {
        hole.classList.remove('is-up');
        return;
      }
      // A critter here while a reaction still holds the last one up must be a new one:
      // end the reaction and draw it fresh so it rises from the hole.
      if (REACTIONS.some((cls) => this.effects.has(`${i}:${cls}`))) {
        for (const cls of REACTIONS) this.effects.get(`${i}:${cls}`)?.();
        this.shown[i] = null;
      }
      if (this.shown[i] !== kind) {
        this.shown[i] = kind;
        hole.dataset.kind = kind;
        hole.classList.remove('is-up');
        this.critters[i].innerHTML = critterSvg(kind);
        // Flush styles so the fresh art starts below the lip and transitions up.
        void hole.offsetWidth;
      }
      hole.classList.add('is-up');
    });
    if (!this.sky.classList.contains('is-drifting')) {
      this.setSun(progress(state));
    } else if (!this.glideAimed) {
      // Aim once at where the sun will be when the glide ends. Moving the target every frame
      // would restart the transition each time and the sun would barely move, then jump.
      this.glideAimed = true;
      this.setSun(progress({ elapsedMs: state.elapsedMs + SUN_GLIDE_MS, roundMs: state.roundMs }));
    }
  }

  play(event: WhackEvent): void {
    // Sky-wide effects first: they are not about a hole.
    if (event.type === 'time-bonus') this.timePop();
    if (event.type === 'time-bonus' || event.type === 'time-penalty') this.drift();
    const hole = this.holes[event.hole];
    if (!hole) return;
    switch (event.type) {
      case 'bonk':
      case 'hat-bonk':
        this.flash(hole, 'is-bonked', 'whack-stars');
        break;
      case 'rabbit-tap':
        this.flash(hole, 'is-offended', 'whack-wiggle');
        break;
      case 'streak':
        this.pop(hole);
        break;
      default:
        break;
    }
  }

  reset(): void {
    for (const finish of [...this.effects.values()]) finish();
    this.holes.forEach((hole, i) => {
      hole.classList.remove('is-up');
      delete hole.dataset.kind;
      this.critters[i].innerHTML = '';
      this.shown[i] = null;
    });
    this.setSun(0);
  }

  private setSun(p: number): void {
    const { x, y } = sunPosition(p);
    this.sky.style.setProperty('--sun-x', x.toFixed(2));
    this.sky.style.setProperty('--sun-y', y.toFixed(2));
  }

  /** Adds `cls` until `animation` (its longest) ends, restarting it if it is already playing. */
  private flash(hole: HTMLElement, cls: string, animation: string): void {
    const key = `${hole.dataset.whackHole}:${cls}`;
    this.effects.get(key)?.();
    void hole.offsetWidth;
    hole.classList.add(cls);
    const onEnd = (e: AnimationEvent): void => {
      if (e.animationName === animation) finish();
    };
    const finish = this.track(key, () => {
      hole.classList.remove(cls);
      hole.removeEventListener('animationend', onEnd);
    });
    hole.addEventListener('animationend', onEnd);
  }

  private pop(hole: HTMLElement): void {
    const pop = document.createElement('span');
    pop.className = 'whack-pop';
    pop.setAttribute('aria-hidden', 'true');
    pop.textContent = '+1';
    hole.append(pop);
    const finish = this.track(pop, () => pop.remove());
    pop.addEventListener('animationend', finish, { once: true });
  }

  /** "+5s ☀︎" floating up inside the sky. */
  private timePop(): void {
    const pop = document.createElement('span');
    pop.className = 'whack-time-pop';
    pop.setAttribute('aria-hidden', 'true');
    pop.textContent = TIME_BONUS_LABEL;
    this.sky.append(pop);
    const finish = this.track(pop, () => pop.remove());
    pop.addEventListener('animationend', finish, { once: true });
  }

  /** Lets the sun glide, rather than jump, to where the changed round puts it. */
  private drift(): void {
    const key = 'sky:is-drifting';
    this.effects.get(key)?.();
    this.sky.classList.add('is-drifting');
    this.glideAimed = false;
    // Held a frame or so past the transition so it can finish before the class goes.
    this.track(key, () => this.sky.classList.remove('is-drifting'), SUN_GLIDE_MS + 50);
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
