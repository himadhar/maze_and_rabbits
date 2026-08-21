import type { InputManager } from '../input/InputManager';
import type { InputAction } from '../input/types';
import { bindHoldButton } from './createShell';

export class TouchControls {
  constructor(
    private readonly root: HTMLElement,
    private readonly input: InputManager,
  ) {}

  bind(): void {
    const buttons = this.root.querySelectorAll<HTMLElement>('[data-action]');
    for (const button of buttons) {
      const action = button.dataset.action as InputAction | undefined;
      if (!action) continue;
      bindHoldButton(
        button,
        action,
        (next) => this.input.press(next),
        (next) => this.input.release(next),
      );
    }
  }
}
