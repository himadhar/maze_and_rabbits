import { setOverlayVisible } from './overlay';

export class HomeView {
  private readonly overlay: HTMLElement | null;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#home-screen');
  }

  show(): void {
    setOverlayVisible(this.overlay, true);
  }

  hide(): void {
    setOverlayVisible(this.overlay, false);
  }

  onPlay(handler: () => void): void {
    this.overlay?.querySelector('[data-home-play]')?.addEventListener('click', handler);
  }

  onLevels(handler: () => void): void {
    this.overlay?.querySelector('[data-home-levels]')?.addEventListener('click', handler);
  }

  onHowToPlay(handler: () => void): void {
    this.overlay?.querySelector('[data-home-howto]')?.addEventListener('click', handler);
  }

  setProfileName(name: string): void {
    const label = this.overlay?.querySelector('[data-home-profile-name]');
    if (label) label.textContent = name;
  }

  onProfile(handler: () => void): void {
    this.overlay?.querySelector('[data-home-profile]')?.addEventListener('click', handler);
  }

  onLeaderboard(handler: () => void): void {
    this.overlay?.querySelector('[data-home-leaderboard]')?.addEventListener('click', handler);
  }

  onGames(handler: () => void): void {
    this.overlay?.querySelector('[data-home-games]')?.addEventListener('click', handler);
  }

  onSettings(handler: () => void): void {
    this.overlay?.querySelector('[data-home-settings]')?.addEventListener('click', handler);
  }
}
