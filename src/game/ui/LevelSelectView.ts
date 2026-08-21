import { setOverlayVisible } from './overlay';

export class LevelSelectView {
  private readonly overlay: HTMLElement | null;
  private readonly grid: HTMLElement | null;
  private pickHandler: ((level: number) => void) | null = null;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#level-select');
    this.grid = root.querySelector('[data-level-grid]');
    this.overlay?.querySelector('[data-levels-back]')?.addEventListener('click', () => {
      this.backHandler?.();
    });
  }

  private backHandler: (() => void) | null = null;

  onPick(handler: (level: number) => void): void {
    this.pickHandler = handler;
  }

  onBack(handler: () => void): void {
    this.backHandler = handler;
  }

  show(items: Array<{ level: number; unlocked: boolean }>): void {
    this.render(items);
    setOverlayVisible(this.overlay, true);
  }

  hide(): void {
    setOverlayVisible(this.overlay, false);
  }

  private render(items: Array<{ level: number; unlocked: boolean }>): void {
    if (!this.grid) return;
    this.grid.replaceChildren();
    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-btn';
      button.dataset.level = String(item.level);
      if (item.unlocked) {
        button.textContent = String(item.level);
        button.addEventListener('click', () => this.pickHandler?.(item.level));
      } else {
        button.textContent = '🔒';
        button.disabled = true;
        button.setAttribute('aria-label', `Level ${item.level} locked`);
      }
      this.grid.append(button);
    }
  }
}
