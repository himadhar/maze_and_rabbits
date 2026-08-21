export type AudioUnlockTrigger = 'gesture' | 'visibility';

/** iOS Safari only resumes Web Audio inside a user gesture, not on visibility. */
export function shouldAttemptAudioUnlock(trigger: AudioUnlockTrigger): boolean {
  return trigger === 'gesture';
}
