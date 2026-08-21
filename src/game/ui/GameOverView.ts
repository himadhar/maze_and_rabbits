import type { GameOverInfo } from '../rabbits/RabbitManager';

export class GameOverView {
  private readonly overlay: HTMLElement | null;
  private readonly levelEl: HTMLElement | null;
  private readonly rescuedEl: HTMLElement | null;
  private readonly scoreEl: HTMLElement | null;
  private readonly retryButton: HTMLButtonElement | null;
  private readonly homeButton: HTMLButtonElement | null;
  private retryHandler: (() => void) | null = null;
  private homeHandler: (() => void) | null = null;
  private visible = false;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#game-over');
    this.levelEl = root.querySelector('[data-game-over-level]');
    this.rescuedEl = root.querySelector('[data-game-over-rescued]');
    this.scoreEl = root.querySelector('[data-game-over-score]');
    this.retryButton = root.querySelector('[data-retry]');
    this.homeButton = root.querySelector('[data-home]');
  }

  onRetry(handler: () => void): void {
    if (this.retryButton && this.retryHandler) {
      this.retryButton.removeEventListener('click', this.retryHandler);
    }
    this.retryHandler = handler;
    this.retryButton?.addEventListener('click', handler);
  }

  onHome(handler: () => void): void {
    if (this.homeButton && this.homeHandler) {
      this.homeButton.removeEventListener('click', this.homeHandler);
    }
    this.homeHandler = handler;
    this.homeButton?.addEventListener('click', handler);
  }

  show(info: GameOverInfo): void {
    if (this.levelEl) this.levelEl.textContent = String(info.level);
    if (this.rescuedEl) this.rescuedEl.textContent = `${info.collected} / ${info.required}`;
    if (this.scoreEl) this.scoreEl.textContent = info.score.toLocaleString('en-US');
    if (this.visible) return;
    this.visible = true;
    if (this.overlay) {
      this.overlay.hidden = false;
      this.overlay.setAttribute('aria-hidden', 'false');
    }
    this.retryButton?.focus();
  }

  hide(): void {
    this.visible = false;
    if (this.overlay) {
      this.overlay.hidden = true;
      this.overlay.setAttribute('aria-hidden', 'true');
    }
  }
}
