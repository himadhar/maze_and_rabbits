/**
 * Drawing helpers shared by the person and every wardrobe. All return SVG markup.
 *
 * Body space, as the viewer sees it: neck at (100, 0), shoulders at (66, 14) and (134, 14),
 * waistband y 97-110 (about 69 to 131 across), crotch y 126, knees y 186, ankles y 252,
 * feet end near y 275. Legs run down x 85 and 115.
 * Head space: neck at (0, 0), face centred on (0, -38) with radius 34, hair up to y -82.
 *
 * To hide what is underneath, cover x 69-131 from the waist to y 151 (the base shorts),
 * end tops at y 114 or lower, and start bottoms at y 98 or higher.
 */

import type { SkinTone } from './types';

export const INK = '#3d2114';
export const GOLD = '#d9a520';
export const CREAM = '#fff6de';

/**
 * Bright, clearly different cloth colours to fill up a piece's list with. The darkest ones are
 * still light enough for ink lines to show on them.
 */
export const CLOTH = {
  white: '#ffffff',
  yellow: '#ffd43b',
  orange: '#f58a2c',
  red: '#d63a34',
  pink: '#f79cc0',
  magenta: '#d6338a',
  purple: '#8a4fbe',
  lilac: '#c9aeea',
  navy: '#3b4f8f',
  blue: '#2f78d6',
  sky: '#7fcdf2',
  teal: '#1fa79c',
  green: '#2f8f4e',
  lime: '#9ccc3c',
  brown: '#8f5c38',
  charcoal: '#5a5a68',
} as const;

export const SKIN_TONES: Record<SkinTone, string> = {
  light: '#f6d3b3',
  tan: '#e0ad7e',
  brown: '#c98a5c',
  deep: '#83533a',
};

export const OUTLINE_WIDTH = 2.5;
export const OUTLINE = `stroke="${INK}" stroke-width="${OUTLINE_WIDTH}" stroke-linejoin="round" stroke-linecap="round"`;

/** The body from neckline to hips; a close-fitting top can use it as it is. */
export const TORSO =
  'M84 4 Q100 14 116 4 L134 14 Q138 24 131 44 L129 112 L71 112 L69 44 Q62 24 66 14 Z';

export type Point = readonly [x: number, y: number];

const SHOULDER: Point = [70, 22];
const ELBOW: Point = [57, 66];
const WRIST: Point = [48, 116];
/** The left arm's centre line; `both` gives the other one. */
export const ARM = `M${SHOULDER.join(' ')} L${ELBOW.join(' ')} L${WRIST.join(' ')}`;

/** How far apart in brightness a detail and the cloth under it must be to show (WCAG ratio). */
const MIN_CONTRAST = 1.5;
/** The same for a detail that is meant to stand out. */
const CLEAR_CONTRAST = 2;

/**
 * The first of these detail colours that shows on the cloth, or the last if none does. Use it
 * for stripes, dots and bands, so that they stay visible in every colour of the piece.
 */
export const against = (cloth: string, ...details: [string, ...string[]]): string =>
  firstShowing(cloth, MIN_CONTRAST, details);

/** Like `against`, for a detail that has to stand out from the cloth. */
export const clearlyAgainst = (cloth: string, ...details: [string, ...string[]]): string =>
  firstShowing(cloth, CLEAR_CONTRAST, details);

const firstShowing = (cloth: string, min: number, details: readonly string[]): string =>
  details.find((detail) => contrast(cloth, detail) >= min) ?? details[details.length - 1];

/** How far apart two #rrggbb colours are in brightness: 1 (equal) to 21. */
export function contrast(one: string, other: string): number {
  const [a, b] = [luminance(one), luminance(other)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Relative luminance of a #rrggbb colour, 0 to 1. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** A filled, ink-outlined shape. */
export const shape = (d: string, fill: string): string =>
  `<path d="${d}" fill="${fill}" ${OUTLINE}/>`;

/** An unfilled line: seams, folds, trims. */
export const mark = (d: string, color: string, width = 2): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** A filled patch without an outline: patterns and panels inside a shape. */
export const patch = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/>`;

/** A soft shadow that works on any colour. */
export const shade = (d: string): string => `<path d="${d}" fill="${INK}" opacity=".13"/>`;

/** An outlined round-ended tube, for arms and legs. */
export const limb = (d: string, width: number, fill: string): string =>
  mark(d, INK, width + 2 * OUTLINE_WIDTH) + mark(d, fill, width);

/** Body-space markup plus its mirror image. Draw the viewer's left. */
export const both = (markup: string): string =>
  `${markup}<g transform="translate(200 0) scale(-1 1)">${markup}</g>`;

/** Head-space markup plus its mirror image. */
export const bothHead = (markup: string): string =>
  `${markup}<g transform="scale(-1 1)">${markup}</g>`;

export const dots = (points: readonly Point[], color: string, r = 3): string =>
  points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');

/** The two edge points across the arm at height `y`, `half` away from its centre: outer, inner. */
function acrossArm(y: number, half: number): [Point, Point] {
  const [from, to] = y <= ELBOW[1] ? [SHOULDER, ELBOW] : [ELBOW, WRIST];
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  const x = from[0] + (dx * (y - from[1])) / dy;
  const [nx, ny] = [(dy / length) * half, (dx / length) * half];
  return [
    [round(x - nx), round(y + ny)],
    [round(x + nx), round(y - ny)],
  ];
}

const round = (n: number): number => Math.round(n * 10) / 10;

/**
 * The left sleeve, ending `reach` down the arm (50 is short, 102 is long). `cuff` is half the
 * width of its opening; 11 just covers the arm. Draw it before the torso, inside `both`.
 */
export function sleeve(fill: string, reach: number, cuff = 11): string {
  const [outer, inner] = acrossArm(reach, cuff);
  const bends = reach > ELBOW[1] + 10;
  const [elbowOuter, elbowInner] = acrossArm(ELBOW[1], Math.max(11, (cuff + 11) / 2));
  return shape(
    `M84 4 L68 11 Q59 15 57 25 ${bends ? `L${elbowOuter.join(' ')} ` : ''}L${outer.join(' ')} ` +
      `L${inner.join(' ')} ${bends ? `L${elbowInner.join(' ')} ` : ''}L82 34 Z`,
    fill,
  );
}

/** A band around the left sleeve between two heights, for cuffs and stripes. */
export function sleeveBand(fill: string, from: number, to: number, half = 11): string {
  const [a, b] = acrossArm(from, half);
  const [c, d] = acrossArm(to, half);
  return shape(`M${a.join(' ')} L${c.join(' ')} L${d.join(' ')} L${b.join(' ')} Z`, fill);
}
