/** Every wardrobe in the game. A new one is a file in `wardrobes/` and a line here. */

import type { GroupId, Piece, Wardrobe } from './types';
import { JAPANESE } from './wardrobes/japanese';
import { SOUTH_INDIAN } from './wardrobes/southIndian';
import { WESTERN } from './wardrobes/western';

export const WARDROBES: readonly Wardrobe[] = [WESTERN, SOUTH_INDIAN, JAPANESE];

export const GROUPS: readonly { id: GroupId; name: string }[] = [
  { id: 'western', name: 'Western' },
  { id: 'indian', name: 'Indian' },
  { id: 'east-asian', name: 'East & Southeast Asian' },
];

const PIECES: ReadonlyMap<string, Piece> = new Map(
  WARDROBES.flatMap(({ pieces }) => pieces.map((piece) => [piece.id, piece] as const)),
);

export function findPiece(id: string): Piece | undefined {
  return PIECES.get(id);
}

export interface WardrobeTabs {
  groups: { id: GroupId; label: string; active: boolean; firstWardrobeId: string }[];
  /** Empty unless the open group has two or more wardrobes. */
  regions: { id: string; label: string; active: boolean }[];
}

/** A group with one wardrobe goes by that wardrobe's name; a group with none is left out. */
export function wardrobeTabs(wardrobes: readonly Wardrobe[], currentId: string): WardrobeTabs {
  const tabs: WardrobeTabs = { groups: [], regions: [] };
  for (const { id, name } of GROUPS) {
    const members = wardrobes.filter(({ group }) => group === id);
    if (members.length === 0) continue;
    const active = members.some((wardrobe) => wardrobe.id === currentId);
    const label = members.length === 1 ? members[0].name : name;
    tabs.groups.push({ id, label, active, firstWardrobeId: members[0].id });
    if (active && members.length > 1) {
      tabs.regions = members.map((wardrobe) => ({
        id: wardrobe.id,
        label: wardrobe.name,
        active: wardrobe.id === currentId,
      }));
    }
  }
  return tabs;
}
