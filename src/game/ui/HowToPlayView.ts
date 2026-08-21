import { setOverlayVisible } from './overlay';

const STEPS = [
  'Move with the arrows or WASD. On a phone, use the D-pad under the maze.',
  'Rescue rabbits before they hide. Dirty rabbits need a towel — tap CLEAN or press SPACE.',
  'Rabbits with two black ears are danger. Do not touch them!',
];

export class HowToPlayView {
  private readonly overlay: HTMLElement | null;
  private readonly copyEl: HTMLElement | null;
  private readonly stepEl: HTMLElement | null;
  private readonly nextButton: HTMLButtonElement | null;
  private readonly skipButton: HTMLButtonElement | null;
  private readonly backButton: HTMLButtonElement | null;
  private step = 0;
  private mode: 'first-run' | 'menu' = 'first-run';
  private doneHandler: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#how-to-play');
    this.copyEl = root.querySelector('[data-howto-copy]');
    this.stepEl = root.querySelector('[data-howto-step]');
    this.nextButton = root.querySelector('[data-howto-next]');
    this.skipButton = root.querySelector('[data-howto-skip]');
    this.backButton = root.querySelector('[data-howto-back]');
    this.nextButton?.addEventListener('click', () => this.next());
    this.skipButton?.addEventListener('click', () => this.finish());
    this.backButton?.addEventListener('click', () => this.finish());
  }

  onDone(handler: () => void): void {
    this.doneHandler = handler;
  }

  show(mode: 'first-run' | 'menu'): void {
    this.mode = mode;
    this.step = 0;
    this.render();
    setOverlayVisible(this.overlay, true);
  }

  hide(): void {
    setOverlayVisible(this.overlay, false);
  }

  private next(): void {
    if (this.step >= STEPS.length - 1) {
      this.finish();
      return;
    }
    this.step += 1;
    this.render();
  }

  private finish(): void {
    this.hide();
    this.doneHandler?.();
  }

  private render(): void {
    if (this.copyEl) this.copyEl.textContent = STEPS[this.step] ?? '';
    if (this.stepEl) this.stepEl.textContent = `${this.step + 1} / ${STEPS.length}`;
    if (this.nextButton) {
      this.nextButton.textContent = this.step >= STEPS.length - 1 ? 'GOT IT' : 'NEXT';
    }
    const firstRun = this.mode === 'first-run';
    if (this.skipButton) this.skipButton.hidden = !firstRun;
    if (this.backButton) this.backButton.hidden = firstRun;
  }
}
