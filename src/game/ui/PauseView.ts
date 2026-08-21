import { setOverlayVisible } from './overlay';

export class PauseView {
  private readonly overlay: HTMLElement | null;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#pause-overlay');
  }

  show(): void {
    setOverlayVisible(this.overlay, true);
  }

  hide(): void {
    setOverlayVisible(this.overlay, false);
  }

  onResume(handler: () => void): void {
    this.overlay?.querySelector('[data-pause-resume]')?.addEventListener('click', handler);
  }

  onSettings(handler: () => void): void {
    this.overlay?.querySelector('[data-pause-settings]')?.addEventListener('click', handler);
  }

  onHome(handler: () => void): void {
    this.overlay?.querySelector('[data-pause-home]')?.addEventListener('click', handler);
  }
}
