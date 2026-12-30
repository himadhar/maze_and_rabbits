/** Pure Dress Up rules: no DOM, no storage. Outfits are never mutated. */

import type { Look, Outfit, Person, Piece, SkinTone, Slot, Wardrobe } from './types';

/** In the order their buttons stand. */
export const PERSONS: readonly Person[] = ['girl', 'boy'];
export const SKINS: readonly SkinTone[] = ['light', 'tan', 'brown', 'deep'];
export const SLOTS: readonly Slot[] = ['top', 'bottom', 'full', 'shoes', 'neck', 'over', 'hair'];
/** Slots `surprise` fills only some of the time. */
const EXTRAS: readonly Slot[] = ['neck', 'over', 'hair'];
const EXTRA_CHANCE = 0.5;

/** Puts a piece on. A full outfit and a top or bottom never go together. */
export function wear(outfit: Outfit, piece: Piece, color: string): Outfit {
  const next: Outfit = { ...outfit, [piece.slot]: { id: piece.id, color } };
  if (piece.slot === 'full') {
    delete next.top;
    delete next.bottom;
  } else if (piece.slot === 'top' || piece.slot === 'bottom') {
    delete next.full;
  }
  return next;
}

export function takeOff(outfit: Outfit, slot: Slot): Outfit {
  const next = { ...outfit };
  delete next[slot];
  return next;
}

/** Changes a worn piece's colour; a piece that is not worn changes nothing. */
export function recolour(outfit: Outfit, pieceId: string, color: string): Outfit {
  const slot = SLOTS.find((candidate) => outfit[candidate]?.id === pieceId);
  return slot ? { ...outfit, [slot]: { id: pieceId, color } } : outfit;
}

export function isEmpty(outfit: Outfit): boolean {
  return SLOTS.every((slot) => !outfit[slot]);
}

export function sameLook(a: Look, b: Look): boolean {
  return (
    a.person === b.person &&
    a.skin === b.skin &&
    SLOTS.every(
      (slot) =>
        a.outfit[slot]?.id === b.outfit[slot]?.id &&
        a.outfit[slot]?.color === b.outfit[slot]?.color,
    )
  );
}

/** What this person can wear, in wardrobe order. */
export function piecesFor(wardrobe: Wardrobe, person: Person): Piece[] {
  return wardrobe.pieces.filter(({ who }) => who === 'both' || who === person);
}

/** A random complete outfit: a full outfit or top + bottom, shoes, and maybe some extras. */
export function surprise(wardrobe: Wardrobe, person: Person, rng: () => number): Outfit {
  const pieces = piecesFor(wardrobe, person);
  const has = (slot: Slot) => pieces.some((piece) => piece.slot === slot);
  const canPair = has('top') && has('bottom');
  const useFull = has('full') && (!canPair || rng() < 0.5);

  const slots: Slot[] = useFull ? ['full', 'shoes'] : ['top', 'bottom', 'shoes'];
  slots.push(...EXTRAS.filter(() => rng() < EXTRA_CHANCE));

  return slots.filter(has).reduce<Outfit>((outfit, slot) => {
    const piece = pick(
      pieces.filter((candidate) => candidate.slot === slot),
      rng,
    );
    return wear(outfit, piece, pick(piece.colors, rng));
  }, {});
}

function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}
