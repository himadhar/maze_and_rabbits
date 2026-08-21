import { describe, expect, it } from 'vitest';
import { AudioBus } from '@/game/audio/AudioBus';
import { shouldAttemptAudioUnlock } from '@/game/audio/unlock';
import { HAPTIC_PATTERNS } from '@/game/audio/haptics';
import type { AudioBackend } from '@/game/audio/types';
import { DEFAULT_SETTINGS, type GameSettings } from '@/game/progress/settings';
import { playerPose, shouldPlayFootstep } from '@/game/views/presentation';

function fakeBackend() {
  const played: string[] = [];
  const haptics: number[][] = [];
  let music = 'stopped';
  let unlocked = false;
  const backend: AudioBackend = {
    playSfx: (id) => {
      played.push(id);
    },
    playMusic: () => {
      music = 'playing';
    },
    stopMusic: () => {
      music = 'stopped';
    },
    pauseMusic: () => {
      if (music === 'playing') music = 'paused';
    },
    resumeMusic: () => {
      if (music === 'paused') music = 'playing';
    },
    haptic: (pattern) => {
      haptics.push(pattern);
    },
    unlock: () => {
      unlocked = true;
    },
    isUnlocked: () => unlocked,
  };
  return {
    backend,
    played,
    haptics,
    get music() {
      return music;
    },
    get unlocked() {
      return unlocked;
    },
  };
}

describe('AudioBus settings gates', () => {
  it('plays SFX and music only when those flags are on', () => {
    const settings: GameSettings = { ...DEFAULT_SETTINGS };
    const fake = fakeBackend();
    const bus = new AudioBus(() => settings, fake.backend);

    bus.playSfx('ui-click');
    bus.startMusic();
    expect(fake.played).toEqual(['ui-click']);
    expect(fake.music).toBe('playing');

    settings.soundEffects = false;
    settings.music = false;
    bus.playSfx('collect');
    bus.startMusic();
    expect(fake.played).toEqual(['ui-click']);
    expect(fake.music).toBe('stopped');
  });

  it('pauses music on pause and resumes only if music is still enabled', () => {
    const settings: GameSettings = { ...DEFAULT_SETTINGS };
    const fake = fakeBackend();
    const bus = new AudioBus(() => settings, fake.backend);
    bus.startMusic();
    bus.pauseMusic();
    expect(fake.music).toBe('paused');
    bus.syncSettings();
    expect(fake.music).toBe('paused');
    bus.resumeMusic();
    expect(fake.music).toBe('playing');

    bus.pauseMusic();
    settings.music = false;
    bus.resumeMusic();
    expect(fake.music).toBe('stopped');
  });

  it('vibrates collect/clean/danger only when haptics are on', () => {
    const settings: GameSettings = { ...DEFAULT_SETTINGS };
    const fake = fakeBackend();
    const bus = new AudioBus(() => settings, fake.backend);

    bus.haptic('collect');
    bus.haptic('clean');
    bus.haptic('danger');
    expect(fake.haptics).toEqual([
      HAPTIC_PATTERNS.collect,
      HAPTIC_PATTERNS.clean,
      HAPTIC_PATTERNS.danger,
    ]);
    expect(HAPTIC_PATTERNS.collect[0]).toBeLessThan(HAPTIC_PATTERNS.clean[0]);
    expect(HAPTIC_PATTERNS.danger.reduce((sum, n) => sum + n, 0)).toBeGreaterThan(
      HAPTIC_PATTERNS.clean[0],
    );

    settings.haptics = false;
    bus.haptic('danger');
    expect(fake.haptics).toHaveLength(3);
  });

  it('maps presentation cues onto the PRD audio inventory', () => {
    const fake = fakeBackend();
    const bus = new AudioBus(() => ({ ...DEFAULT_SETTINGS }), fake.backend);
    bus.handleCues([
      { type: 'spawn', kind: 'normal', x: 0, y: 0 },
      { type: 'collect', id: 1, x: 0, y: 0 },
      { type: 'clean', x: 0, y: 0 },
      { type: 'warning' },
      { type: 'danger', x: 0, y: 0 },
      { type: 'complete', finale: false },
      { type: 'hide', id: 2, x: 0, y: 0 },
    ]);
    expect(fake.played).toEqual([
      'spawn',
      'collect',
      'clean',
      'warning',
      'game-over',
      'level-complete',
    ]);
    expect(fake.haptics).toEqual([
      HAPTIC_PATTERNS.collect,
      HAPTIC_PATTERNS.clean,
      HAPTIC_PATTERNS.danger,
    ]);
  });

  it('plays a special sting for the Level 10 finale', () => {
    const fake = fakeBackend();
    const bus = new AudioBus(() => ({ ...DEFAULT_SETTINGS }), fake.backend);
    bus.handleCues([{ type: 'complete', finale: true }]);
    expect(fake.played).toEqual(['finale']);
  });

  it('unlocks the backend on a user gesture without requiring a second audio path', () => {
    const fake = fakeBackend();
    const bus = new AudioBus(() => ({ ...DEFAULT_SETTINGS }), fake.backend);
    expect(bus.isUnlocked()).toBe(false);
    bus.unlock();
    expect(bus.isUnlocked()).toBe(true);
    expect(fake.unlocked).toBe(true);
  });

  it('does not treat tab visibility as an iOS user-gesture unlock', () => {
    expect(shouldAttemptAudioUnlock('gesture')).toBe(true);
    expect(shouldAttemptAudioUnlock('visibility')).toBe(false);
  });
});

describe('player presentation helpers', () => {
  it('picks idle/walk/clean/celebrate/game-over poses without a second CLEAN path', () => {
    expect(playerPose({ moving: false, cleaning: false, gameOver: false, complete: false })).toBe(
      'idle',
    );
    expect(playerPose({ moving: true, cleaning: false, gameOver: false, complete: false })).toBe(
      'walk',
    );
    expect(playerPose({ moving: true, cleaning: true, gameOver: false, complete: false })).toBe(
      'clean',
    );
    expect(playerPose({ moving: false, cleaning: false, gameOver: true, complete: false })).toBe(
      'gameover',
    );
    expect(playerPose({ moving: false, cleaning: false, gameOver: false, complete: true })).toBe(
      'celebrate',
    );
  });

  it('spaces footsteps while walking and not frozen', () => {
    expect(shouldPlayFootstep(0, true, false)).toBe(true);
    expect(shouldPlayFootstep(100, true, false)).toBe(false);
    expect(shouldPlayFootstep(280, true, false)).toBe(true);
    expect(shouldPlayFootstep(280, true, true)).toBe(false);
    expect(shouldPlayFootstep(280, false, false)).toBe(false);
  });
});
