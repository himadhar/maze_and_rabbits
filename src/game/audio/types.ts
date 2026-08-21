export type SfxId =
  | 'ui-click'
  | 'footstep'
  | 'spawn'
  | 'collect'
  | 'towel'
  | 'clean'
  | 'warning'
  | 'game-over'
  | 'level-complete'
  | 'finale';

export type HapticKind = 'collect' | 'clean' | 'danger';

export interface AudioBackend {
  playSfx(id: SfxId): void;
  playMusic(): void;
  stopMusic(): void;
  pauseMusic(): void;
  resumeMusic(): void;
  haptic(pattern: number[]): void;
  unlock?(): void;
  isUnlocked?(): boolean;
}
