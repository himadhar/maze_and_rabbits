import { completeOverlayModel, type CompleteOverlayInput } from './completeCopy';

export type LevelCompleteInfo = CompleteOverlayInput;

export class LevelCompleteView {
  private readonly overlay: HTMLElement | null;
  private readonly titleEl: HTMLElement | null;
  private readonly copyEl: HTMLElement | null;
  private readonly levelEl: HTMLElement | null;
  private readonly rescuedEl: HTMLElement | null;
  private readonly rescuedLabelEl: HTMLElement | null;
  private readonly scoreEl: HTMLElement | null;
  private readonly scoreLabelEl: HTMLElement | null;
  private readonly timeRow: HTMLElement | null;
  private readonly timeEl: HTMLElement | null;
  private readonly primaryButton: HTMLButtonElement | null;
  private readonly levelsButton: HTMLButtonElement | null;
  private readonly homeButton: HTMLButtonElement | null;
  private continueHandler: (() => void) | null = null;
  private levelsHandler: (() => void) | null = null;
  private homeHandler: (() => void) | null = null;
  private visible = false;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#level-complete');
    this.titleEl = root.querySelector('[data-complete-title]');
    this.copyEl = root.querySelector('[data-complete-copy]');
    this.levelEl = root.querySelector('[data-complete-level]');
    this.rescuedEl = root.querySelector('[data-complete-rescued]');
    this.rescuedLabelEl = root.querySelector('[data-complete-rescued-label]');
    this.scoreEl = root.querySelector('[data-complete-score]');
    this.scoreLabelEl = root.querySelector('[data-complete-score-label]');
    this.timeRow = root.querySelector('[data-complete-time-row]');
    this.timeEl = root.querySelector('[data-complete-time]');
    this.primaryButton = root.querySelector('[data-complete-primary]');
    this.levelsButton = root.querySelector('[data-complete-levels]');
    this.homeButton = root.querySelector('[data-complete-home]');
  }

  onContinue(handler: () => void): void {
    if (this.primaryButton && this.continueHandler) {
      this.primaryButton.removeEventListener('click', this.continueHandler);
    }
    this.continueHandler = handler;
    this.primaryButton?.addEventListener('click', handler);
  }

  onLevels(handler: () => void): void {
    if (this.levelsButton && this.levelsHandler) {
      this.levelsButton.removeEventListener('click', this.levelsHandler);
    }
    this.levelsHandler = handler;
    this.levelsButton?.addEventListener('click', handler);
  }

  onHome(handler: () => void): void {
    if (this.homeButton && this.homeHandler) {
      this.homeButton.removeEventListener('click', this.homeHandler);
    }
    this.homeHandler = handler;
    this.homeButton?.addEventListener('click', handler);
  }

  show(info: LevelCompleteInfo): void {
    const model = completeOverlayModel(info);
    this.overlay?.classList.toggle('is-finale', info.isFinal);
    if (this.titleEl) this.titleEl.textContent = model.title;
    if (this.copyEl) this.copyEl.textContent = model.copy;
    if (this.levelEl) this.levelEl.textContent = String(info.level);
    if (this.rescuedEl) this.rescuedEl.textContent = model.rescued;
    if (this.rescuedLabelEl) this.rescuedLabelEl.textContent = model.rescuedLabel;
    if (this.scoreEl) this.scoreEl.textContent = model.score;
    if (this.scoreLabelEl) this.scoreLabelEl.textContent = model.scoreLabel;
    if (this.timeEl) this.timeEl.textContent = model.bestTime ?? '';
    if (this.timeRow) this.timeRow.hidden = model.bestTime === null;
    if (this.primaryButton) this.primaryButton.textContent = model.primaryLabel;
    if (this.levelsButton) this.levelsButton.hidden = !model.showLevels;
    if (this.visible) return;
    this.visible = true;
    if (this.overlay) {
      this.overlay.hidden = false;
      this.overlay.setAttribute('aria-hidden', 'false');
    }
    this.primaryButton?.focus();
  }

  hide(): void {
    this.visible = false;
    this.overlay?.classList.remove('is-finale');
    if (this.overlay) {
      this.overlay.hidden = true;
      this.overlay.setAttribute('aria-hidden', 'true');
    }
  }
}
