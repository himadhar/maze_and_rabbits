export type TouchControlMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  music: boolean;
  soundEffects: boolean;
  haptics: boolean;
  touchControls: TouchControlMode;
}

export const DEFAULT_SETTINGS: GameSettings = {
  music: true,
  soundEffects: true,
  haptics: true,
  touchControls: 'auto',
};

export function parseSettings(value: unknown): GameSettings {
  if (!value || typeof value !== 'object') return { ...DEFAULT_SETTINGS };
  const raw = value as Partial<GameSettings>;
  return {
    music: typeof raw.music === 'boolean' ? raw.music : DEFAULT_SETTINGS.music,
    soundEffects:
      typeof raw.soundEffects === 'boolean' ? raw.soundEffects : DEFAULT_SETTINGS.soundEffects,
    haptics: typeof raw.haptics === 'boolean' ? raw.haptics : DEFAULT_SETTINGS.haptics,
    touchControls: parseTouchControlMode(raw.touchControls),
  };
}

export function resolveShowTouchControls(mode: TouchControlMode, autoShow: boolean): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return autoShow;
}

function parseTouchControlMode(value: unknown): TouchControlMode {
  if (value === 'on' || value === 'off' || value === 'auto') return value;
  return DEFAULT_SETTINGS.touchControls;
}
