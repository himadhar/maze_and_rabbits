import { DASH_TAP_WINDOW_MS } from '../config/constants';
import type { Direction, InputAction } from './types';

const KEY_BINDINGS: Record<string, InputAction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'clean',
};

export interface PressOptions {
  shift?: boolean;
  taps?: boolean;
}

export class InputManager {
  private readonly heldDirections: InputAction[] = [];
  private cleanHeld = false;
  private cleanPressed = false;
  private dashQueued: Direction | null = null;
  private taps: { action: InputAction; at: number }[] = [];
  private detachKeyboard: (() => void) | null = null;

  constructor(private readonly clock: () => number = now) {}

  press(action: InputAction, options: PressOptions = {}): void {
    if (action === 'clean') {
      this.taps = [];
      if (!this.cleanHeld) {
        this.cleanPressed = true;
      }
      this.cleanHeld = true;
      return;
    }

    const alreadyHeld = this.heldDirections.includes(action);
    if (!alreadyHeld) {
      if (options.shift) {
        this.queueDash(action);
        this.taps = [];
      } else if (options.taps !== false) {
        this.recordTap(action);
      }
    }

    const existing = this.heldDirections.indexOf(action);
    if (existing >= 0) {
      this.heldDirections.splice(existing, 1);
    }
    this.heldDirections.push(action);
  }

  release(action: InputAction): void {
    if (action === 'clean') {
      this.cleanHeld = false;
      return;
    }

    const existing = this.heldDirections.indexOf(action);
    if (existing >= 0) {
      this.heldDirections.splice(existing, 1);
    }
  }

  getDirection(): Direction {
    const current = this.heldDirections[this.heldDirections.length - 1];
    return directionFromAction(current);
  }

  isCleanHeld(): boolean {
    return this.cleanHeld;
  }

  consumeCleanPressed(): boolean {
    const pressed = this.cleanPressed;
    this.cleanPressed = false;
    return pressed;
  }

  consumeDash(): Direction | null {
    const dash = this.dashQueued;
    this.dashQueued = null;
    return dash;
  }

  bindKeyboard(target: Window | Document = window): void {
    this.unbindKeyboard();

    const onKeyDown = (event: Event) => {
      const keyboardEvent = event as KeyboardEvent;
      if (isTextEntryTarget(keyboardEvent.target)) return;
      if (isShiftKey(keyboardEvent) && !keyboardEvent.repeat) {
        const held = this.getDirection();
        if (held.x !== 0 || held.y !== 0) {
          this.dashQueued = held;
        }
        return;
      }

      const action = actionFromKeyboardEvent(keyboardEvent);
      if (!action) return;
      keyboardEvent.preventDefault();
      if (keyboardEvent.repeat) {
        if (action === 'clean') return;
        this.press(action, { taps: false });
        return;
      }
      this.press(action, { shift: keyboardEvent.shiftKey, taps: false });
    };

    const onKeyUp = (event: Event) => {
      const keyboardEvent = event as KeyboardEvent;
      if (isTextEntryTarget(keyboardEvent.target)) return;
      const action = actionFromKeyboardEvent(keyboardEvent);
      if (!action) return;
      keyboardEvent.preventDefault();
      this.release(action);
    };

    target.addEventListener('keydown', onKeyDown, { passive: false });
    target.addEventListener('keyup', onKeyUp, { passive: false });

    this.detachKeyboard = () => {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
    };
  }

  unbindKeyboard(): void {
    this.detachKeyboard?.();
    this.detachKeyboard = null;
  }

  snapshot(): { direction: Direction; cleanHeld: boolean } {
    return {
      direction: this.getDirection(),
      cleanHeld: this.cleanHeld,
    };
  }

  private recordTap(action: InputAction): void {
    const at = this.clock();
    const last = this.taps[this.taps.length - 1];
    if (!last || last.action !== action || at - last.at > DASH_TAP_WINDOW_MS) {
      this.taps = [{ action, at }];
      return;
    }
    this.taps.push({ action, at });
    if (this.taps.length >= 3) {
      this.queueDash(action);
      this.taps = [];
    }
  }

  private queueDash(action: InputAction): void {
    const direction = directionFromAction(action);
    if (direction.x === 0 && direction.y === 0) return;
    this.dashQueued = direction;
  }
}

export function actionFromKeyboardEvent(
  event: Pick<KeyboardEvent, 'code' | 'key'>,
): InputAction | null {
  if (event.code && KEY_BINDINGS[event.code]) {
    return KEY_BINDINGS[event.code];
  }
  if (event.key === ' ') return 'clean';
  const key = event.key.toLowerCase();
  if (key === 'w') return 'up';
  if (key === 's') return 'down';
  if (key === 'a') return 'left';
  if (key === 'd') return 'right';
  if (key === 'arrowup') return 'up';
  if (key === 'arrowdown') return 'down';
  if (key === 'arrowleft') return 'left';
  if (key === 'arrowright') return 'right';
  return null;
}

function directionFromAction(action: InputAction | undefined): Direction {
  if (action === 'up') return { x: 0, y: -1 };
  if (action === 'down') return { x: 0, y: 1 };
  if (action === 'left') return { x: -1, y: 0 };
  if (action === 'right') return { x: 1, y: 0 };
  return { x: 0, y: 0 };
}

function isShiftKey(event: KeyboardEvent): boolean {
  return event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.key === 'Shift';
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** Typing a name (e.g. "Sasha D") must not be swallowed as WASD / Space game input. */
export function isTextEntryTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset'].includes(target.type);
  }
  return false;
}
