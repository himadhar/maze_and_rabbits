/** Dressing like a paper doll: one piece at a time follows the pointer and snaps on. */

import { DOLL_VIEWBOX, pieceMarkup } from './doll';
import type { Person, Piece, Slot } from './types';

export interface DragSource {
  piece: Piece;
  color: string;
  /** The slot the piece is lifted out of, or null when it comes from the tray. */
  from: Slot | null;
}

/**
 * The host must not replace the touched nodes while a drag is active: that can end a touch.
 * Its callbacks run once the pointer has let go, so they may render freely.
 */
export interface DragHost {
  /** Stable element that listens and holds the ghost. */
  root: HTMLElement;
  /** Drop area; has the class `is-target` while a piece is held over it. */
  stage: HTMLElement;
  doll: SVGSVGElement;
  /** Who is being dressed; a piece in the hand looks the way it will on them. */
  person(): Person;
  /** The piece to take when the pointer goes down on `target` at `at` (client coordinates). */
  source(target: Element, at: Point): DragSource | null;
  /** A piece was let go over the stage, or flown there, and has landed. */
  onDrop(piece: Piece): void;
  /** A worn piece was let go anywhere else. */
  onRemove(slot: Slot): void;
  /** The pointer went up again without dragging; `from` is as in `DragSource`. */
  onTap(piece: Piece, from: Slot | null): void;
}

const TAP_SLOP_PX = 8;
const SNAP_MS = 170;
const OVERSHOOT_PX = 8;

export interface Point {
  x: number;
  y: number;
}

/** The picture in the hand: as big as the doll and lying exactly over it when untransformed. */
interface Ghost {
  element: SVGSVGElement;
  /** Where the middle of the piece is when it is worn, in client coordinates. */
  home: Point;
}

interface Press extends DragSource {
  pointerId: number;
  start: Point;
  /** Null until the pointer has moved far enough to be a drag. */
  ghost: Ghost | null;
}

export class PieceDrag {
  private press: Press | null = null;
  /** Set while a piece travels to its place; calling it puts the piece on right away. */
  private land: (() => void) | null = null;
  /** A piece on its way back to the tray; nothing depends on it arriving. */
  private returning: SVGSVGElement | null = null;
  /** The browser may still send a click for a press that has been dealt with. */
  private swallowClick = false;
  private readonly listeners = new AbortController();

  constructor(private readonly host: DragHost) {
    const { root } = host;
    const { signal } = this.listeners;
    root.addEventListener('pointerdown', this.onDown, { signal });
    root.addEventListener('pointermove', this.onMove, { signal });
    root.addEventListener('pointerup', this.onUp, { signal });
    root.addEventListener('pointercancel', this.onLost, { signal });
    root.addEventListener('lostpointercapture', this.onLost, { signal });
    root.addEventListener('contextmenu', this.onContextMenu, { signal });
    // Capturing, to come before the host's own handlers.
    root.addEventListener('click', this.onClick, { signal, capture: true });
    root.addEventListener('keydown', this.onKey, { signal, capture: true });

    const cancel = () => this.cancel();
    window.addEventListener('blur', cancel, { signal });
    window.addEventListener('resize', cancel, { signal });
    document.addEventListener('visibilitychange', () => document.hidden && cancel(), { signal });
  }

  /** Puts a held piece back where it came from. One that was already let go lands at once. */
  cancel(): void {
    this.release();
    this.land?.();
    this.returning?.remove();
  }

  destroy(): void {
    this.cancel();
    this.listeners.abort();
  }

  /** Sends a piece from the middle of `start` to its place on the person. */
  fly(piece: Piece, color: string, start: Element): void {
    this.land?.();
    this.snap(piece, this.makeGhost(piece, color), middle(start));
  }

  private onDown = (event: PointerEvent): void => {
    if (this.press) {
      if (event.pointerId !== this.press.pointerId) return;
      // The same pointer goes down again: its release never reached the page.
      this.cancel();
    }
    this.swallowClick = false;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const start = { x: event.clientX, y: event.clientY };
    const source = event.target instanceof Element ? this.host.source(event.target, start) : null;
    // While a piece is landing, what the person wears is about to change.
    if (!source || (source.from && this.land)) return;
    try {
      this.host.root.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone, so its release would never arrive.
      return;
    }
    this.press = { ...source, pointerId: event.pointerId, start, ghost: null };
  };

  private onMove = (event: PointerEvent): void => {
    const { press } = this;
    if (press?.pointerId !== event.pointerId) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) this.cancel();
    else this.follow(press, event);
  };

  private onUp = (event: PointerEvent): void => {
    const { press } = this;
    if (press?.pointerId !== event.pointerId) return;
    // The last stretch may come without a move of its own.
    this.follow(press, event);
    const { piece, from, ghost, start } = press;
    const end = { x: event.clientX, y: event.clientY };

    this.endPress();
    this.land?.();
    if (!ghost) {
      this.host.onTap(piece, from);
    } else if (this.isOverStage(event)) {
      this.snap(piece, ghost, end, from);
    } else if (from) {
      this.putBack(ghost.element, from);
      this.host.onRemove(from);
    } else {
      this.sendBack(ghost, end, start);
    }
  };

  private onLost = (event: PointerEvent): void => {
    if (this.press?.pointerId === event.pointerId) this.cancel();
  };

  /** A long press or Ctrl-click must not open a menu over the piece in the hand. */
  private onContextMenu = (event: Event): void => {
    if (this.press) event.preventDefault();
  };

  private onClick = (event: MouseEvent): void => {
    // `detail` is 0 for clicks made without a pointer, which no press leaves behind.
    if (this.press || (this.swallowClick && event.detail > 0)) {
      this.swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    this.land?.();
  };

  private onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (this.press) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    this.land?.();
  };

  /** Moves the held piece under the pointer, picking it up first if this is now a drag. */
  private follow(press: Press, event: PointerEvent): void {
    const { stage, root } = this.host;
    const pointer = { x: event.clientX, y: event.clientY };
    if (!press.ghost) {
      if (Math.hypot(pointer.x - press.start.x, pointer.y - press.start.y) < TAP_SLOP_PX) return;
      press.ghost = this.makeGhost(press.piece, press.color);
      root.classList.add('is-dragging');
      if (press.from) this.wornElement(press.from)?.style.setProperty('visibility', 'hidden');
    }
    const { element, home } = press.ghost;
    element.style.transform = `translate(${pointer.x - home.x}px, ${pointer.y - home.y}px)`;
    stage.classList.toggle('is-target', this.isOverStage(event));
  }

  private makeGhost(piece: Piece, color: string): Ghost {
    const { root, doll } = this.host;
    const rootBox = root.getBoundingClientRect();
    const box = doll.getBoundingClientRect();
    const element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    element.setAttribute('class', 'dress-ghost');
    element.setAttribute('viewBox', DOLL_VIEWBOX);
    element.setAttribute('preserveAspectRatio', doll.getAttribute('preserveAspectRatio') ?? '');
    element.setAttribute('aria-hidden', 'true');
    element.style.left = `${box.left - rootBox.left}px`;
    element.style.top = `${box.top - rootBox.top}px`;
    element.style.width = `${box.width}px`;
    element.style.height = `${box.height}px`;
    element.innerHTML = pieceMarkup(piece, color, this.host.person());
    root.append(element);
    return { element, home: middle(element.firstElementChild!) };
  }

  /** Slides a ghost from `start` to its place with a small overshoot, then hands the piece over. */
  private snap(piece: Piece, { element, home }: Ghost, start: Point, from?: Slot | null): void {
    const land = () => {
      this.land = null;
      this.putBack(element, from);
      this.host.onDrop(piece);
    };
    this.land = land;

    const [dx, dy] = [start.x - home.x, start.y - home.y];
    const distance = Math.hypot(dx, dy);
    if (distance < 1 || prefersLessMotion()) {
      land();
      return;
    }
    const past = -Math.min(OVERSHOOT_PX, distance / 4) / distance;
    element.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)`, easing: 'ease-out' },
        {
          transform: `translate(${dx * past}px, ${dy * past}px)`,
          offset: 0.7,
          easing: 'ease-in-out',
        },
        { transform: 'translate(0, 0)' },
      ],
      { duration: SNAP_MS, fill: 'forwards' },
    ).onfinish = () => {
      // Landing renders, so it waits, in place, for a pointer that has gone down meanwhile.
      // It may also have been landed early.
      if (this.land === land && !this.press) land();
    };
  }

  /** Glides a ghost from the pointer to where it was taken from in the tray. */
  private sendBack({ element, home }: Ghost, from: Point, to: Point): void {
    this.returning?.remove();
    if (prefersLessMotion()) {
      element.remove();
      return;
    }
    this.returning = element;
    const at = ({ x, y }: Point) => `translate(${x - home.x}px, ${y - home.y}px)`;
    element.animate([{ transform: at(from) }, { transform: at(to) }], {
      duration: SNAP_MS,
      easing: 'ease-out',
      fill: 'forwards',
    }).onfinish = () => element.remove();
  }

  /** Lets go of whatever is pressed and leaves the screen as it was before. */
  private release(): void {
    const { press } = this;
    if (!press) return;
    this.endPress();
    if (press.ghost) this.putBack(press.ghost.element, press.from);
  }

  private endPress(): void {
    this.press = null;
    this.swallowClick = true;
    this.host.stage.classList.remove('is-target');
    this.host.root.classList.remove('is-dragging');
  }

  private putBack(ghost: SVGSVGElement, from?: Slot | null): void {
    ghost.remove();
    if (from) this.wornElement(from)?.style.removeProperty('visibility');
  }

  private wornElement(slot: Slot): SVGGElement | null {
    return this.host.doll.querySelector<SVGGElement>(`[data-dress-worn="${slot}"]`);
  }

  private isOverStage({ clientX, clientY }: PointerEvent): boolean {
    const { left, right, top, bottom } = this.host.stage.getBoundingClientRect();
    return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
  }
}

export function prefersLessMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function middle(element: Element): Point {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}
