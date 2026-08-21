import type { LevelIntroCopy } from '../navigation/levelIntro';
import { setOverlayVisible } from './overlay';

export class LevelIntroView {
  private readonly overlay: HTMLElement | null;
  private readonly titleEl: HTMLElement | null;
  private readonly goalEl: HTMLElement | null;
  private readonly warningEl: HTMLElement | null;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#level-intro');
    this.titleEl = root.querySelector('[data-intro-title]');
    this.goalEl = root.querySelector('[data-intro-goal]');
    this.warningEl = root.querySelector('[data-intro-warning]');
    this.overlay?.querySelector('[data-intro-start]')?.addEventListener('click', () => {
      this.startHandler?.();
    });
    this.overlay?.querySelector('[data-intro-back]')?.addEventListener('click', () => {
      this.backHandler?.();
    });
  }

  private startHandler: (() => void) | null = null;
  private backHandler: (() => void) | null = null;

  onStart(handler: () => void): void {
    this.startHandler = handler;
  }

  onBack(handler: () => void): void {
    this.backHandler = handler;
  }

  show(copy: LevelIntroCopy): void {
    if (this.titleEl) this.titleEl.textContent = copy.title;
    if (this.goalEl) this.goalEl.textContent = copy.goal;
    if (this.warningEl) {
      const warning = copy.warning;
      this.warningEl.hidden = !warning;
      this.warningEl.textContent = warning ? `⚠ ${warning}` : '';
    }
    setOverlayVisible(this.overlay, true);
  }

  hide(): void {
    setOverlayVisible(this.overlay, false);
  }
}
