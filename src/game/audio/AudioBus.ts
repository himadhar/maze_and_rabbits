import type { GameSettings } from '../progress/settings';
import type { PresentationCue } from '../views/presentation';
import { HAPTIC_PATTERNS } from './haptics';
import type { AudioBackend, HapticKind, SfxId } from './types';

export class AudioBus {
  private musicDesired = false;
  private musicHeld = false;

  constructor(
    private readonly getSettings: () => GameSettings,
    private readonly backend: AudioBackend,
  ) {}

  unlock(): void {
    this.backend.unlock?.();
  }

  isUnlocked(): boolean {
    return this.backend.isUnlocked?.() ?? true;
  }

  playSfx(id: SfxId): void {
    if (!this.getSettings().soundEffects) return;
    this.backend.playSfx(id);
  }

  startMusic(): void {
    this.musicDesired = true;
    this.musicHeld = false;
    if (this.getSettings().music) this.backend.playMusic();
    else this.backend.stopMusic();
  }

  stopMusic(): void {
    this.musicDesired = false;
    this.musicHeld = false;
    this.backend.stopMusic();
  }

  pauseMusic(): void {
    this.musicHeld = true;
    this.backend.pauseMusic();
  }

  resumeMusic(): void {
    this.musicHeld = false;
    if (!this.musicDesired) return;
    if (this.getSettings().music) this.backend.resumeMusic();
    else this.backend.stopMusic();
  }

  syncSettings(): void {
    if (!this.getSettings().music || !this.musicDesired) {
      this.backend.stopMusic();
      return;
    }
    if (this.musicHeld) {
      this.backend.pauseMusic();
      return;
    }
    this.backend.playMusic();
  }

  haptic(kind: HapticKind): void {
    if (!this.getSettings().haptics) return;
    this.backend.haptic(HAPTIC_PATTERNS[kind]);
  }

  handleCues(cues: readonly PresentationCue[]): void {
    for (const cue of cues) {
      if (cue.type === 'spawn') this.playSfx('spawn');
      if (cue.type === 'collect') {
        this.playSfx('collect');
        this.haptic('collect');
      }
      if (cue.type === 'clean') {
        this.playSfx('clean');
        this.haptic('clean');
      }
      if (cue.type === 'warning') this.playSfx('warning');
      if (cue.type === 'danger') {
        this.playSfx('game-over');
        this.haptic('danger');
        this.stopMusic();
      }
      if (cue.type === 'complete') {
        this.playSfx(cue.finale ? 'finale' : 'level-complete');
        this.stopMusic();
      }
    }
  }
}
