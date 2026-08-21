import { describe, expect, it } from 'vitest';
import { InputManager, actionFromKeyboardEvent } from '@/game/input/InputManager';

class FakeKey extends Event {
  readonly key: string;
  readonly code: string;
  readonly shiftKey: boolean;
  readonly repeat = false;

  constructor(type: string, init: { key: string; code: string; shiftKey?: boolean }) {
    super(type, { bubbles: true, cancelable: true });
    this.key = init.key;
    this.code = init.code;
    this.shiftKey = init.shiftKey ?? false;
  }
}

describe('InputManager', () => {
  it('maps arrow keys and WASD to the same directions', () => {
    expect(actionFromKeyboardEvent({ code: 'ArrowUp', key: 'ArrowUp' })).toBe('up');
    expect(actionFromKeyboardEvent({ code: 'KeyW', key: 'w' })).toBe('up');
    expect(actionFromKeyboardEvent({ code: 'ArrowLeft', key: 'ArrowLeft' })).toBe('left');
    expect(actionFromKeyboardEvent({ code: 'KeyA', key: 'a' })).toBe('left');
    expect(actionFromKeyboardEvent({ code: 'Space', key: ' ' })).toBe('clean');
  });

  it('moves continuously while a direction is held, then stops on release', () => {
    const input = new InputManager();
    input.press('right');
    expect(input.getDirection()).toEqual({ x: 1, y: 0 });
    input.press('right');
    expect(input.getDirection()).toEqual({ x: 1, y: 0 });
    input.release('right');
    expect(input.getDirection()).toEqual({ x: 0, y: 0 });
  });

  it('uses the most recently pressed direction while multiple keys are held', () => {
    const input = new InputManager();
    input.press('right');
    input.press('up');
    expect(input.getDirection()).toEqual({ x: 0, y: -1 });
    input.release('up');
    expect(input.getDirection()).toEqual({ x: 1, y: 0 });
  });

  it('routes SPACE and the CLEAN button through the same action', () => {
    const keyboard = new InputManager();
    keyboard.press('clean');
    expect(keyboard.isCleanHeld()).toBe(true);
    expect(keyboard.consumeCleanPressed()).toBe(true);
    expect(keyboard.consumeCleanPressed()).toBe(false);

    const touch = new InputManager();
    touch.press('clean');
    expect(touch.isCleanHeld()).toBe(true);
    expect(touch.consumeCleanPressed()).toBe(true);
    touch.release('clean');
    expect(touch.isCleanHeld()).toBe(false);
  });

  it('lets a held movement direction resume after CLEAN is released', () => {
    const input = new InputManager();
    input.press('right');
    input.press('clean');
    expect(input.getDirection()).toEqual({ x: 1, y: 0 });
    expect(input.isCleanHeld()).toBe(true);
    input.release('clean');
    expect(input.getDirection()).toEqual({ x: 1, y: 0 });
  });

  it('queues a corridor dash on Shift + arrow or Shift + WASD', () => {
    const arrows = new InputManager();
    arrows.press('right', { shift: true });
    expect(arrows.consumeDash()).toEqual({ x: 1, y: 0 });
    expect(arrows.consumeDash()).toBeNull();
    expect(arrows.getDirection()).toEqual({ x: 1, y: 0 });

    const wasd = new InputManager();
    wasd.press('up', { shift: true });
    expect(wasd.consumeDash()).toEqual({ x: 0, y: -1 });
  });

  it('queues a corridor dash after three quick D-pad taps on the same direction', () => {
    let now = 1000;
    const input = new InputManager(() => now);

    for (let i = 0; i < 3; i += 1) {
      input.press('right');
      input.release('right');
      now += 100;
    }

    expect(input.consumeDash()).toEqual({ x: 1, y: 0 });
  });

  it('does not dash from three keyboard taps; Shift + arrow still dashes', () => {
    const input = new InputManager();
    const target = new EventTarget();
    input.bindKeyboard(target as unknown as Window);

    for (let i = 0; i < 3; i += 1) {
      target.dispatchEvent(new FakeKey('keydown', { key: 'ArrowRight', code: 'ArrowRight' }));
      target.dispatchEvent(new FakeKey('keyup', { key: 'ArrowRight', code: 'ArrowRight' }));
    }

    expect(input.consumeDash()).toBeNull();

    target.dispatchEvent(
      new FakeKey('keydown', { key: 'ArrowRight', code: 'ArrowRight', shiftKey: true }),
    );
    expect(input.consumeDash()).toEqual({ x: 1, y: 0 });
    input.unbindKeyboard();
  });

  it('does not dash from a hold, a slow third tap, a direction change, or CLEAN', () => {
    let now = 0;
    const hold = new InputManager(() => now);
    hold.press('right');
    now += 500;
    hold.release('right');
    expect(hold.consumeDash()).toBeNull();

    const slow = new InputManager(() => now);
    slow.press('right');
    slow.release('right');
    now += 100;
    slow.press('right');
    slow.release('right');
    now += 400;
    slow.press('right');
    slow.release('right');
    expect(slow.consumeDash()).toBeNull();

    const turned = new InputManager(() => now);
    turned.press('right');
    turned.release('right');
    now += 80;
    turned.press('up');
    turned.release('up');
    now += 80;
    turned.press('right');
    turned.release('right');
    expect(turned.consumeDash()).toBeNull();

    const cleaned = new InputManager(() => now);
    cleaned.press('right');
    cleaned.release('right');
    now += 80;
    cleaned.press('clean');
    cleaned.release('clean');
    now += 80;
    cleaned.press('right');
    cleaned.release('right');
    now += 80;
    cleaned.press('right');
    cleaned.release('right');
    expect(cleaned.consumeDash()).toBeNull();
  });
});
