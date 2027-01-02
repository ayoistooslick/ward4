/**
 * Per-character art metadata used by the animation layer.
 *
 * Eye boxes are normalised to the trimmed illustration box (0..1, x right,
 * y down). They let the animator draw an eyelid for the blink animation over
 * the generated artwork. When an entry has no eye boxes, blink falls back to a
 * small brow twitch.
 */
export type EyeBox = { x: number; y: number; w: number; h: number };

export type BlinkMeta = {
  skin: string;
  eyes: EyeBox[];
};

export const BLINK: Record<string, BlinkMeta> = {
  nurse: {
    skin: '#f2bbaa',
    eyes: [
      { x: 0.422, y: 0.1295, w: 0.096, h: 0.03 },
      { x: 0.6125, y: 0.126, w: 0.101, h: 0.031 },
    ],
  },
  paul: { skin: '#e8b08c', eyes: [] },
  ivan: { skin: '#f4c6a4', eyes: [] },
  sophie: { skin: '#f3bfa0', eyes: [] },
  derek: { skin: '#9a5b3c', eyes: [] },
  ellen: { skin: '#efc4ad', eyes: [] },
  noah: { skin: '#f6c9a9', eyes: [] },
  claire: { skin: '#f5c7a8', eyes: [] },
  marcus: { skin: '#e3ac8b', eyes: [] },
  grace: { skin: '#f0c9b6', eyes: [] },
  leo: { skin: '#f2c19f', eyes: [] },
  amara: { skin: '#8a5238', eyes: [] },
  ben: { skin: '#eeb894', eyes: [] },
};
