/** Shared Dress Up types: what a piece of clothing is and what a person is wearing. */

export type Slot = 'top' | 'bottom' | 'full' | 'shoes' | 'neck' | 'over' | 'hair';
export type Person = 'girl' | 'boy';
export type SkinTone = 'light' | 'tan' | 'brown' | 'deep';
export type GroupId = 'western' | 'indian' | 'east-asian';

export interface Piece {
  id: string;
  name: string;
  /** The name with soft hyphens, if a word of it is too long for the smallest tiles. */
  tileName?: string;
  slot: Slot;
  who: Person | 'both';
  /** 4–12 different #rrggbb colours, 12 where possible; the first is the default. */
  colors: readonly string[];
  /** Thumbnail viewBox when the slot's default frames it badly. */
  view?: string;
  /** SVG markup in body space (head space for `hair`), as this person wears it. */
  draw(color: string, person: Person): string;
}

export interface Wardrobe {
  id: string;
  name: string;
  group: GroupId;
  pieces: readonly Piece[];
  /** What the picture on the start screen leaves off someone, to show what is underneath. */
  cardWithout?: Partial<Record<Person, Slot>>;
}

export interface WornPiece {
  id: string;
  color: string;
}

export type Outfit = Partial<Record<Slot, WornPiece>>;

export interface Look {
  person: Person;
  skin: SkinTone;
  outfit: Outfit;
}
