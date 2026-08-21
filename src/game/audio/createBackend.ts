import { vibrateWith } from './haptics';
import type { AudioBackend, SfxId } from './types';

type Tone = {
  freq: number;
  duration: number;
  delay?: number;
  type?: OscillatorType;
  gain?: number;
};

const SFX: Record<SfxId, Tone[]> = {
  'ui-click': [{ freq: 880, duration: 0.05, type: 'square', gain: 0.08 }],
  footstep: [{ freq: 150, duration: 0.06, type: 'triangle', gain: 0.06 }],
  spawn: [
    { freq: 520, duration: 0.08, type: 'sine', gain: 0.09 },
    { freq: 740, duration: 0.1, delay: 0.05, type: 'sine', gain: 0.08 },
  ],
  collect: [
    { freq: 660, duration: 0.08, type: 'sine', gain: 0.1 },
    { freq: 880, duration: 0.12, delay: 0.06, type: 'sine', gain: 0.09 },
  ],
  towel: [{ freq: 210, duration: 0.1, type: 'sawtooth', gain: 0.05 }],
  clean: [
    { freq: 740, duration: 0.08, type: 'triangle', gain: 0.08 },
    { freq: 1180, duration: 0.14, delay: 0.05, type: 'sine', gain: 0.07 },
  ],
  warning: [
    { freq: 420, duration: 0.09, type: 'square', gain: 0.07 },
    { freq: 320, duration: 0.1, delay: 0.1, type: 'square', gain: 0.07 },
  ],
  'game-over': [
    { freq: 196, duration: 0.22, type: 'sawtooth', gain: 0.08 },
    { freq: 147, duration: 0.35, delay: 0.18, type: 'sawtooth', gain: 0.09 },
  ],
  'level-complete': [
    { freq: 523, duration: 0.12, type: 'sine', gain: 0.09 },
    { freq: 659, duration: 0.12, delay: 0.1, type: 'sine', gain: 0.09 },
    { freq: 784, duration: 0.22, delay: 0.2, type: 'sine', gain: 0.1 },
  ],
  finale: [
    { freq: 523, duration: 0.12, type: 'sine', gain: 0.1 },
    { freq: 659, duration: 0.12, delay: 0.1, type: 'sine', gain: 0.1 },
    { freq: 784, duration: 0.16, delay: 0.2, type: 'sine', gain: 0.11 },
    { freq: 1046, duration: 0.28, delay: 0.34, type: 'triangle', gain: 0.12 },
    { freq: 1318, duration: 0.32, delay: 0.48, type: 'sine', gain: 0.1 },
  ],
};

const MUSIC = [262, 330, 392, 440, 392, 330, 294, 262];

export function createBrowserAudioBackend(): AudioBackend {
  const vibrate = readVibrate();
  const haptic: AudioBackend['haptic'] = (pattern) => vibrateWith(pattern, vibrate);

  if (typeof window === 'undefined') return silentBackend(haptic);

  const AudioContextCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return silentBackend(haptic);

  try {
    return new WebAudioBackend(new AudioContextCtor(), haptic);
  } catch {
    return silentBackend(haptic);
  }
}

function silentBackend(haptic: AudioBackend['haptic']): AudioBackend {
  return {
    playSfx: () => undefined,
    playMusic: () => undefined,
    stopMusic: () => undefined,
    pauseMusic: () => undefined,
    resumeMusic: () => undefined,
    haptic,
    unlock: () => undefined,
    isUnlocked: () => true,
  };
}

function readVibrate(): ((pattern: number | number[]) => boolean) | undefined {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return undefined;
  return navigator.vibrate.bind(navigator);
}

class WebAudioBackend implements AudioBackend {
  private readonly master: GainNode;
  private readonly musicGain: GainNode;
  private readonly sfxGain: GainNode;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private musicIndex = 0;
  private musicOn = false;
  private musicPaused = false;

  constructor(
    private readonly ctx: AudioContext,
    readonly haptic: AudioBackend['haptic'],
  ) {
    this.master = ctx.createGain();
    this.master.gain.value = 1;
    this.master.connect(ctx.destination);
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    this.musicGain.connect(this.master);
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 1;
    this.sfxGain.connect(this.master);
  }

  unlock(): void {
    void this.ctx.resume();
    this.playSilentUnlock();
  }

  isUnlocked(): boolean {
    return this.ctx.state === 'running';
  }

  playSfx(id: SfxId): void {
    this.unlock();
    for (const tone of SFX[id]) {
      this.beep(tone, this.sfxGain);
    }
  }

  playMusic(): void {
    this.unlock();
    this.musicOn = true;
    this.musicPaused = false;
    this.musicGain.gain.value = 0.11;
    if (this.musicTimer === null) this.tickMusic();
  }

  stopMusic(): void {
    this.musicOn = false;
    this.musicPaused = false;
    this.musicIndex = 0;
    this.clearMusic();
    this.musicGain.gain.value = 0;
  }

  pauseMusic(): void {
    this.musicPaused = true;
    this.clearMusic();
    this.musicGain.gain.value = 0;
  }

  resumeMusic(): void {
    if (!this.musicOn) return;
    this.playMusic();
  }

  private tickMusic(): void {
    if (!this.musicOn || this.musicPaused) return;
    const freq = MUSIC[this.musicIndex % MUSIC.length];
    this.musicIndex += 1;
    this.beep({ freq, duration: 0.28, type: 'sine', gain: 0.22 }, this.musicGain);
    this.musicTimer = setTimeout(() => {
      this.musicTimer = null;
      this.tickMusic();
    }, 360);
  }

  private clearMusic(): void {
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playSilentUnlock(): void {
    try {
      const buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.master);
      source.start(0);
    } catch {
      // Gesture unlock can race resume(); later playSfx/playMusic retry.
    }
  }

  private beep(tone: Tone, output: GainNode): void {
    const start = this.ctx.currentTime + (tone.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = tone.type ?? 'sine';
    osc.frequency.setValueAtTime(tone.freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(tone.gain ?? 0.08, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.duration);
    osc.connect(gain);
    gain.connect(output);
    osc.start(start);
    osc.stop(start + tone.duration + 0.02);
  }
}
