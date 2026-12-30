/** Per-player Dress Up save: the lookbook and the outfits being worked on. */

import type { KeyValueStore } from '../board/storage';
import { findPiece, WARDROBES } from './catalog';
import { PERSONS, SKINS, SLOTS, isEmpty, piecesFor, sameLook, wear } from './logic';
import type { Look, Outfit, Person, Piece, SkinTone, Wardrobe } from './types';

export const DRESS_UP_KEY = 'dress-up-save';
export const LOOK_LIMIT = 48;
/** Far more looks than anyone can save; a stored id above it is damage. */
const MAX_ID = 1e9;

export interface SavedLook extends Look {
  id: number;
}

/** Each person's outfits by wardrobe id; one that was never worn may be missing. */
export type Outfits = Record<Person, Record<string, Outfit>>;

/** Everything being worked on, and which person and wardrobe are shown. */
export interface Draft {
  person: Person;
  skin: SkinTone;
  /** Id of the wardrobe shown. */
  wardrobe: string;
  outfits: Outfits;
}

export interface DressUpSave extends Draft {
  /** Newest first. */
  looks: SavedLook[];
  /** Never goes down, so a removed look's id is not used again. */
  nextId: number;
}

export function loadSave(storage: KeyValueStore): DressUpSave {
  const raw = readRaw(storage);
  const rawLooks = Array.isArray(raw.looks) ? raw.looks.filter(isRecord) : [];
  const save: DressUpSave = {
    ...readDraft(raw),
    looks: [],
    nextId: rawLooks.reduce(
      (next, { id }) => (isId(id) ? Math.max(next, id + 1) : next),
      isId(raw.nextId) ? raw.nextId : 1,
    ),
  };

  const usedIds = new Set<number>();
  for (const rawLook of rawLooks) {
    if (save.looks.length === LOOK_LIMIT) break;
    const look = readLook(rawLook);
    if (isEmpty(look.outfit)) continue;
    const id = isId(rawLook.id) && !usedIds.has(rawLook.id) ? rawLook.id : save.nextId++;
    usedIds.add(id);
    save.looks.push({ ...look, id });
  }
  return save;
}

export function saveDraft(storage: KeyValueStore, draft: Draft): void {
  write(storage, { ...loadSave(storage), ...draft });
}

/** How this person looks in this wardrobe: in vest and shorts until dressed. */
export function lookIn({ skin, outfits }: Draft, person: Person, wardrobe: string): Look {
  return { person, skin, outfit: outfits[person][wardrobe] ?? {} };
}

/** Replaces the outfit shown and no other. An empty one is left out. */
export function dress(draft: Draft, outfit: Outfit): Draft {
  const { person, wardrobe, outfits } = draft;
  const own = { ...outfits[person], [wardrobe]: outfit };
  if (isEmpty(outfit)) delete own[wardrobe];
  return { ...draft, outfits: { ...outfits, [person]: own } };
}

/** Shows a look in its own person and wardrobe, in place of the outfit there. */
export function openInDraft(draft: Draft, { person, skin, outfit }: Look): Draft {
  const wardrobe = wardrobeOf(outfit) ?? draft.wardrobe;
  return dress({ ...draft, person, skin, wardrobe }, outfit);
}

/** Id of the wardrobe the first worn piece, in slot order, comes from. */
export function wardrobeOf(outfit: Outfit): string | null {
  for (const slot of SLOTS) {
    const piece = findPiece(outfit[slot]?.id ?? '');
    if (piece) return WARDROBES.find(({ pieces }) => pieces.includes(piece))?.id ?? null;
  }
  return null;
}

/** Adds a look to the front of the lookbook, unless it is already anywhere in there. */
export function addLook(
  storage: KeyValueStore,
  look: Look,
): 'saved' | 'duplicate' | 'full' | 'empty' {
  if (isEmpty(look.outfit)) return 'empty';
  const save = loadSave(storage);
  if (save.looks.some((saved) => sameLook(saved, look))) return 'duplicate';
  if (save.looks.length >= LOOK_LIMIT) return 'full';
  write(storage, {
    ...save,
    looks: [{ ...look, id: save.nextId }, ...save.looks],
    nextId: save.nextId + 1,
  });
  return 'saved';
}

export function removeLook(storage: KeyValueStore, id: number): void {
  const save = loadSave(storage);
  write(storage, { ...save, looks: save.looks.filter((look) => look.id !== id) });
}

/** Something is worn and the look is not in the lookbook. */
export function isUnsaved(look: Look, looks: readonly SavedLook[]): boolean {
  return !isEmpty(look.outfit) && !looks.some((saved) => sameLook(saved, look));
}

function write(storage: KeyValueStore, save: DressUpSave): void {
  storage.setItem(DRESS_UP_KEY, JSON.stringify(save));
}

function readRaw(storage: KeyValueStore): Record<string, unknown> {
  try {
    const raw: unknown = JSON.parse(storage.getItem(DRESS_UP_KEY) ?? 'null');
    return isRecord(raw) ? raw : {};
  } catch {
    return {};
  }
}

function readDraft(raw: Record<string, unknown>): Draft {
  if (isRecord(raw.draft) && !isRecord(raw.outfits))
    return readOldDraft(raw.draft, raw.otherOutfit);
  const rawOutfits = isRecord(raw.outfits) ? raw.outfits : {};
  const outfitsOf = (person: Person) => {
    const own = rawOutfits[person];
    return readOutfits(person, ({ id }) => (isRecord(own) ? own[id] : null));
  };
  return {
    ...readWho(raw),
    wardrobe: (WARDROBES.find(({ id }) => id === raw.wardrobe) ?? WARDROBES[0]).id,
    outfits: { girl: outfitsOf('girl'), boy: outfitsOf('boy') },
  };
}

/**
 * Saves used to hold one outfit per person, from any mix of wardrobes: the draft's and the other
 * person's. Each piece goes to its own wardrobe.
 */
function readOldDraft(rawDraft: Record<string, unknown>, rawOther: unknown): Draft {
  const who = readWho(rawDraft);
  const outfitsOf = (person: Person) =>
    readOutfits(person, () => (person === who.person ? rawDraft.outfit : rawOther));
  const offered = WARDROBES.flatMap((wardrobe) => piecesFor(wardrobe, who.person));
  return {
    ...who,
    wardrobe: wardrobeOf(readOutfit(rawDraft.outfit, offered)) ?? WARDROBES[0].id,
    outfits: { girl: outfitsOf('girl'), boy: outfitsOf('boy') },
  };
}

/** The outfits, leaving out empty ones, with only the pieces their wardrobe offers this person. */
function readOutfits(
  person: Person,
  rawOutfit: (wardrobe: Wardrobe) => unknown,
): Record<string, Outfit> {
  const outfits: Record<string, Outfit> = {};
  for (const wardrobe of WARDROBES) {
    const outfit = readOutfit(rawOutfit(wardrobe), piecesFor(wardrobe, person));
    if (!isEmpty(outfit)) outfits[wardrobe.id] = outfit;
  }
  return outfits;
}

function readLook(raw: Record<string, unknown>): Look {
  return { ...readWho(raw), outfit: readOutfit(raw.outfit) };
}

function readWho(raw: Record<string, unknown>): { person: Person; skin: SkinTone } {
  return {
    person: PERSONS.find((person) => person === raw.person) ?? 'girl',
    skin: SKINS.find((skin) => skin === raw.skin) ?? 'brown',
  };
}

/**
 * Re-wears the known pieces, or only those `offered`. Colours are drawn into SVG markup, so only
 * listed ones get through.
 */
function readOutfit(raw: unknown, offered?: readonly Piece[]): Outfit {
  if (!isRecord(raw)) return {};
  return SLOTS.reduce<Outfit>((outfit, slot) => {
    const worn = raw[slot];
    if (!isRecord(worn) || typeof worn.id !== 'string') return outfit;
    const piece = findPiece(worn.id);
    if (!piece || (offered && !offered.includes(piece))) return outfit;
    const color = piece.colors.find((listed) => listed === worn.color) ?? piece.colors[0];
    return wear(outfit, piece, color);
  }, {});
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_ID;
}
