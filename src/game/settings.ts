/** Local audio preferences (not part of gameplay state). */

export type AudioSettings = {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
};

const KEY = 'ward4.audio.v1';
export const DEFAULT_AUDIO: AudioSettings = { musicVolume: 0.5, sfxVolume: 0.8, muted: false };

function clamp01(n: unknown, fallback: number): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
}

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_AUDIO };
    const data = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      musicVolume: clamp01(data.musicVolume, DEFAULT_AUDIO.musicVolume),
      sfxVolume: clamp01(data.sfxVolume, DEFAULT_AUDIO.sfxVolume),
      muted: Boolean(data.muted),
    };
  } catch {
    return { ...DEFAULT_AUDIO };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* preferences are optional; ignore storage failure */
  }
}
