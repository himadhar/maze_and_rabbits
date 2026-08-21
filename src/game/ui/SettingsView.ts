import type { GameSettings, TouchControlMode } from '../progress/settings';
import { setOverlayVisible } from './overlay';

export class SettingsView {
  private readonly overlay: HTMLElement | null;
  private changeHandler: ((patch: Partial<GameSettings>) => void) | null = null;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#settings-screen');
    this.overlay?.querySelector('[data-settings-back]')?.addEventListener('click', () => {
      this.backHandler?.();
    });
    this.overlay?.querySelectorAll<HTMLElement>('[data-setting]').forEach((group) => {
      group.querySelectorAll<HTMLButtonElement>('[data-value]').forEach((button) => {
        button.addEventListener('click', () => {
          const key = group.dataset.setting;
          const value = button.dataset.value;
          if (!key || value === undefined) return;
          this.changeHandler?.(patchFromControl(key, value));
        });
      });
    });
  }

  private backHandler: (() => void) | null = null;

  onChange(handler: (patch: Partial<GameSettings>) => void): void {
    this.changeHandler = handler;
  }

  onBack(handler: () => void): void {
    this.backHandler = handler;
  }

  show(settings: GameSettings): void {
    this.sync(settings);
    setOverlayVisible(this.overlay, true);
  }

  hide(): void {
    setOverlayVisible(this.overlay, false);
  }

  sync(settings: GameSettings): void {
    this.markSelected('music', settings.music ? 'on' : 'off');
    this.markSelected('soundEffects', settings.soundEffects ? 'on' : 'off');
    this.markSelected('haptics', settings.haptics ? 'on' : 'off');
    this.markSelected('touchControls', settings.touchControls);
  }

  private markSelected(setting: string, value: string): void {
    const group = this.overlay?.querySelector(`[data-setting="${setting}"]`);
    group?.querySelectorAll<HTMLButtonElement>('[data-value]').forEach((button) => {
      button.classList.toggle('is-selected', button.dataset.value === value);
    });
  }
}

function patchFromControl(key: string, value: string): Partial<GameSettings> {
  if (key === 'touchControls') {
    return { touchControls: value as TouchControlMode };
  }
  return { [key]: value === 'on' } as Partial<GameSettings>;
}
