export class HudView {
  private readonly baskets: HTMLElement | null;
  private readonly level: HTMLElement | null;
  private readonly score: HTMLElement | null;
  private readonly pauseButton: HTMLButtonElement | null;
  private pauseHandler: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.baskets = root.querySelector('.hud-baskets');
    this.level = root.querySelector('.hud-level');
    this.score = root.querySelector('.hud-score');
    this.pauseButton = root.querySelector('[data-pause]');
  }

  onPause(handler: () => void): void {
    if (this.pauseButton && this.pauseHandler) {
      this.pauseButton.removeEventListener('click', this.pauseHandler);
    }
    this.pauseHandler = handler;
    this.pauseButton?.addEventListener('click', handler);
  }

  setLevel(level: number): void {
    if (!this.level) return;
    this.level.textContent = `LV ${level}`;
  }

  setBasket(collected: number, required: number): void {
    if (!this.baskets) return;
    this.baskets.textContent = `🧺 ${collected}/${required}`;
  }

  setScore(score: number): void {
    if (!this.score) return;
    this.score.textContent = score.toLocaleString('en-US');
  }
}
