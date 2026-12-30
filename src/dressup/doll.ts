/** Draws the person, dressed or not. Pure SVG markup, no DOM. */

import {
  ARM,
  both,
  bothHead,
  dots,
  INK,
  limb,
  mark,
  OUTLINE,
  OUTLINE_WIDTH,
  patch,
  shape,
  SKIN_TONES,
  TORSO,
} from './art';
import { findPiece } from './catalog';
import type { Look, Person, Piece, Slot } from './types';

export const DOLL_VIEWBOX = '45 0 210 400';

const HAIR = '#2e1d16';
const EYES = '#24160d';

/** Worn on the body, back to front. The hair piece goes on after the head. */
const BODY_SLOTS: readonly Slot[] = ['shoes', 'bottom', 'top', 'full', 'neck', 'over'];

/** Thumbnail framing per slot, in the piece's own space. */
const THUMB_VIEWS: Record<Slot, string> = {
  top: '28 -6 144 134',
  bottom: '40 88 120 184',
  full: '20 -8 160 290',
  shoes: '54 238 92 46',
  neck: '56 -6 88 112',
  over: '28 -6 144 156',
  hair: '-66 -102 132 74',
};

const inBodySpace = (markup: string): string =>
  `<g transform="translate(150 104) scale(.92 1.02) translate(-100 0)">${markup}</g>`;

const inHeadSpace = (markup: string): string =>
  `<g transform="translate(150 104) scale(.92)">${markup}</g>`;

/** A piece where it sits on the person. */
export function pieceMarkup(piece: Piece, color: string, person: Person): string {
  return (piece.slot === 'hair' ? inHeadSpace : inBodySpace)(piece.draw(color, person));
}

/** The inside of an svg with `DOLL_VIEWBOX`. */
export function dollMarkup(look: Look): string {
  const skin = SKIN_TONES[look.skin];
  return (
    inHeadSpace(backHair(look.person)) +
    inBodySpace(body(skin)) +
    BODY_SLOTS.map((slot) => worn(look, slot)).join('') +
    inHeadSpace(head(look.person, skin)) +
    worn(look, 'hair')
  );
}

/** Outlines are as thick as in the default thumbnail of a top, however large the piece is. */
export function thumbSvg(piece: Piece, color: string, person: Person): string {
  const viewBox = piece.view ?? THUMB_VIEWS[piece.slot];
  const size = thumbSize(viewBox);
  return svg(
    viewBox,
    piece
      .draw(color, person)
      .replace(INK_LINES, (_, start, width) => `${start}${+inkWidth(+width, size).toFixed(2)}"`),
  );
}

const INK_LINES = new RegExp(`(stroke="${INK}" stroke-width=")([\\d.]+)"`, 'g');

/** An ink line wider than an outline is a tube seen past its filling; only its rim is resized. */
function inkWidth(width: number, size: number): number {
  return width <= OUTLINE_WIDTH ? width * size : width + 2 * OUTLINE_WIDTH * (size - 1);
}

/** How much larger than a top's this thumbnail's frame is, in the direction that fills a tile. */
function thumbSize(viewBox: string): number {
  const [, , topWidth, topHeight] = THUMB_VIEWS.top.split(' ').map(Number);
  const [, , width, height] = viewBox.split(' ').map(Number);
  return Math.max(width / topWidth, height / topHeight);
}

export function lookSvg(look: Look): string {
  return svg(DOLL_VIEWBOX, dollMarkup(look));
}

/** Pictures are decorative; whatever holds them carries the label. */
function svg(viewBox: string, markup: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true">${markup}</svg>`;
}

function worn(look: Look, slot: Slot): string {
  const item = look.outfit[slot];
  const piece = item && findPiece(item.id);
  return piece
    ? `<g data-dress-worn="${slot}">${pieceMarkup(piece, item.color, look.person)}</g>`
    : '';
}

function body(skin: string): string {
  const arm = limb(ARM, 13, skin);
  const leg =
    limb('M85 110 V258', 18, skin) +
    shape('M76 256 H95 V272 H66 Q66 264 76 262 Z', skin) +
    patch('M76 252 H94 V263 H76 Z', skin);
  return (
    both(arm) +
    both(leg) +
    shape(TORSO, skin) +
    patch('M91 -12 H109 V-4 Q109 2 116 4 L114 12 H86 L84 4 Q91 2 91 -4 Z', skin) +
    both(mark('M91 -12 V-4 Q91 2 84 4', INK, OUTLINE_WIDTH)) +
    `<g data-dress-base="vest">${shape(
      'M80 6.2 Q100 34 120 6.2 L126 9.6 Q124 30 131 46 L129 112 H71 L69 46 Q76 30 74 9.6 Z',
      '#fffdf5',
    )}</g>` +
    `<g data-dress-base="shorts">${shape(
      'M71 104 H129 L130 150 H103 L100 126 L97 150 H70 Z',
      '#dfe7ee',
    )}</g>`
  );
}

function backHair(person: Person): string {
  return person === 'girl'
    ? shape('M-37 -44 Q-40 -82 0 -82 Q40 -82 37 -44 L41 6 Q30 14 22 4 L-22 4 Q-30 14 -41 6 Z', HAIR)
    : '';
}

function head(person: Person, skin: string): string {
  const fringe =
    person === 'girl'
      ? 'M-34 -40 Q-36 -78 0 -78 Q36 -78 34 -40 Q26 -58 4 -62 Q-20 -58 -34 -40 Z'
      : 'M-35 -38 Q-42 -82 0 -82 Q42 -82 35 -38 Q30 -54 22 -58 Q0 -50 -20 -60 Q-32 -54 -35 -38 Z';
  const cheek = '<ellipse cx="-20" cy="-24" rx="5" ry="3" fill="#e8806a" opacity=".55"/>';
  return (
    bothHead(`<circle cx="-34" cy="-34" r="6" fill="${skin}" ${OUTLINE}/>`) +
    `<circle cx="0" cy="-38" r="34" fill="${skin}" ${OUTLINE}/>` +
    shape(fringe, HAIR) +
    dots(
      [
        [-12, -34],
        [12, -34],
      ],
      EYES,
      4,
    ) +
    dots(
      [
        [-10.5, -35.5],
        [13.5, -35.5],
      ],
      '#ffffff',
      1.3,
    ) +
    bothHead(cheek) +
    mark('M-9 -20 Q0 -11 9 -20', EYES, 2.5)
  );
}
