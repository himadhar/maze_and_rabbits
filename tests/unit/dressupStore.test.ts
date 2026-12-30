import { describe, expect, it } from 'vitest';
import { hasPlayed } from '@/board/games';
import { memoryBoardStorage } from '@/board/storage';
import { DRESS_UP } from '@/dressup/boardEntry';
import { findPiece } from '@/dressup/catalog';
import { SKINS, wear } from '@/dressup/logic';
import {
  DRESS_UP_KEY,
  LOOK_LIMIT,
  addLook,
  dress,
  isUnsaved,
  loadSave,
  lookIn,
  openInDraft,
  removeLook,
  saveDraft,
  wardrobeOf,
  type Draft,
} from '@/dressup/store';
import type { Look, Outfit, Piece } from '@/dressup/types';

function piece(id: string): Piece {
  const found = findPiece(id);
  if (!found) throw new Error(`No piece ${id}`);
  return found;
}

const shirt = piece('western-shirt');
const trousers = piece('western-trousers');
const sneakers = piece('western-sneakers');
const gown = piece('western-dress');
const tie = piece('western-tie');
const necklace = piece('south-indian-necklace');
const saree = piece('south-indian-silk-saree');
const haori = piece('japanese-haori');

const look = (outfit: Outfit, extra: Partial<Look> = {}): Look => ({
  person: 'girl',
  skin: 'brown',
  outfit,
  ...extra,
});
const inShirt = (color = shirt.colors[0]) => look(wear({}, shirt, color));

const A = look(wear(wear({}, shirt, shirt.colors[1]), trousers, trousers.colors[2]), {
  person: 'boy',
  skin: 'deep',
});
const B = look(wear({}, gown, gown.colors[0]));

/** What a player who has never dressed anyone starts from. */
const FRESH: Draft = {
  person: 'girl',
  skin: 'brown',
  wardrobe: 'western',
  outfits: { girl: {}, boy: {} },
};
/** A's boy on show, with the girl dressed in two wardrobes. */
const DRAFT: Draft = {
  person: 'boy',
  skin: 'deep',
  wardrobe: 'western',
  outfits: {
    girl: { western: B.outfit, 'south-indian': wear({}, necklace, necklace.colors[3]) },
    boy: { western: A.outfit },
  },
};

/** Loads a save whose stored form is exactly `value`. */
const loadRaw = (value: unknown) =>
  loadSave(memoryBoardStorage({ [DRESS_UP_KEY]: JSON.stringify(value) }));
const junkPiece = () => ({ id: 'gone', color: '#fff' });
/** Loads one stored look with this outfit. */
const loadOutfit = (outfit: unknown) =>
  loadRaw({ looks: [{ id: 1, person: 'girl', skin: 'tan', outfit }], nextId: 2 }).looks[0]?.outfit;

describe('saving looks', () => {
  it('brings back looks, newest first, and every outfit in progress', () => {
    const storage = memoryBoardStorage();
    addLook(storage, A);
    addLook(storage, B);
    saveDraft(storage, DRAFT);
    expect(loadSave(storage)).toEqual({
      ...DRAFT,
      looks: [
        { ...B, id: 2 },
        { ...A, id: 1 },
      ],
      nextId: 3,
    });
  });

  it('keeps the person, skin and wardrobe when nobody is dressed', () => {
    const storage = memoryBoardStorage();
    const bare: Draft = { ...FRESH, person: 'boy', skin: 'light', wardrobe: 'japanese' };
    saveDraft(storage, bare);
    expect(loadSave(storage)).toEqual({ ...bare, looks: [], nextId: 1 });
  });

  it('adds no copy of a look already in the lookbook, the newest or an older one', () => {
    const storage = memoryBoardStorage();
    expect(addLook(storage, A)).toBe('saved');
    expect(addLook(storage, A)).toBe('duplicate');
    expect(addLook(storage, B)).toBe('saved');
    const before = loadSave(storage);

    const reopened = openInDraft(before, before.looks[1]);
    expect(addLook(storage, lookIn(reopened, reopened.person, reopened.wardrobe))).toBe(
      'duplicate',
    );
    expect(loadSave(storage)).toEqual(before);
    expect(addLook(storage, { ...A, skin: 'light' })).toBe('saved');
  });

  it('is full at the limit until a look is removed, and never reuses an id', () => {
    const storage = memoryBoardStorage();
    const everyShirt = SKINS.flatMap((skin) =>
      shirt.colors.map((color) => ({ ...inShirt(color), skin })),
    );
    for (const different of everyShirt.slice(0, LOOK_LIMIT)) {
      expect(addLook(storage, different)).toBe('saved');
    }
    const before = loadSave(storage);
    expect(before.looks).toHaveLength(48);
    expect(addLook(storage, B)).toBe('full');
    expect(loadSave(storage)).toEqual(before);
    expect(addLook(storage, before.looks[0])).toBe('duplicate');
    expect(addLook(storage, before.looks[LOOK_LIMIT - 1])).toBe('duplicate');

    removeLook(storage, 48);
    expect(addLook(storage, B)).toBe('saved');
    const after = loadSave(storage);
    expect(after.looks).toHaveLength(48);
    expect(after.looks[0].id).toBe(49);
  });

  it('remembers the next id once every look is removed', () => {
    const storage = memoryBoardStorage();
    addLook(storage, A);
    removeLook(storage, 1);
    expect(loadSave(storage)).toEqual({ ...FRESH, looks: [], nextId: 2 });
  });

  it('keeps every outfit when looks are added and removed', () => {
    const storage = memoryBoardStorage();
    saveDraft(storage, DRAFT);
    addLook(storage, A);
    removeLook(storage, 1);
    expect(loadSave(storage)).toMatchObject(DRAFT);
  });

  it('does not save an empty outfit', () => {
    const storage = memoryBoardStorage();
    expect(addLook(storage, look({}))).toBe('empty');
    expect(loadSave(storage).looks).toEqual([]);
  });

  it('knows when an outfit is unsaved', () => {
    const looks = [
      { ...B, id: 2 },
      { ...A, id: 1 },
    ];
    expect(isUnsaved(look({}), looks)).toBe(false);
    expect(isUnsaved(A, looks)).toBe(false);
    expect(isUnsaved({ ...A, skin: 'tan' }, looks)).toBe(true);
    expect(isUnsaved(A, [])).toBe(true);
  });
});

describe('an outfit for each person and wardrobe', () => {
  it('dresses only the person shown, in the wardrobe shown', () => {
    const outfit = wear({}, haori, haori.colors[1]);
    const next = dress({ ...DRAFT, person: 'girl', wardrobe: 'japanese' }, outfit);
    expect(lookIn(next, 'girl', 'japanese')).toEqual({ person: 'girl', skin: 'deep', outfit });
    expect(lookIn(next, 'boy', 'japanese').outfit).toEqual({});
    expect(next.outfits).toEqual({
      girl: { ...DRAFT.outfits.girl, japanese: outfit },
      boy: DRAFT.outfits.boy,
    });
    expect(DRAFT.outfits.girl).not.toHaveProperty('japanese');
  });

  it('keeps nothing for a wardrobe that was only looked at, or emptied', () => {
    const visited = dress({ ...DRAFT, person: 'girl', wardrobe: 'japanese' }, {});
    expect(visited.outfits).toEqual(DRAFT.outfits);
    const emptied = dress(DRAFT, {});
    expect(emptied.outfits).toEqual({ girl: DRAFT.outfits.girl, boy: {} });
    expect(lookIn(emptied, 'boy', 'western').outfit).toEqual({});
  });

  it('names the wardrobe of the first worn piece in slot order', () => {
    expect(wardrobeOf({})).toBeNull();
    expect(wardrobeOf({ hair: { id: 'gone', color: '' } })).toBeNull();
    expect(wardrobeOf(wear({}, necklace, necklace.colors[0]))).toBe('south-indian');
    const mixed = wear(wear({}, haori, haori.colors[0]), necklace, necklace.colors[0]);
    expect(wardrobeOf(mixed)).toBe('south-indian');
    expect(wardrobeOf(wear(mixed, shirt, shirt.colors[0]))).toBe('western');
  });

  it('opens a look in its own person and wardrobe and replaces only the outfit there', () => {
    const outfit = wear({}, saree, saree.colors[2]);
    expect(openInDraft(DRAFT, look(outfit, { skin: 'tan' }))).toEqual({
      person: 'girl',
      skin: 'tan',
      wardrobe: 'south-indian',
      outfits: {
        girl: { western: B.outfit, 'south-indian': outfit },
        boy: DRAFT.outfits.boy,
      },
    });
  });

  it('opens a mixed look whole, in the wardrobe of its first piece', () => {
    const mixed = look(wear(wear({}, haori, haori.colors[0]), shirt, shirt.colors[1]));
    const next = openInDraft(FRESH, mixed);
    expect(next.wardrobe).toBe('western');
    expect(lookIn(next, 'girl', 'western')).toEqual(mixed);
  });
});

describe('saves from when an outfit could mix wardrobes', () => {
  const worn = ({ id, colors }: Piece, color = colors[1]) => ({ id, color });

  it('sorts a mixed draft and the other outfit into their wardrobes', () => {
    const mixed = { bottom: worn(trousers), neck: worn(necklace), over: worn(haori) };
    const save = loadRaw({
      looks: [{ ...B, id: 4 }],
      draft: { person: 'girl', skin: 'tan', outfit: mixed },
      otherOutfit: { top: worn(shirt), over: worn(haori) },
      nextId: 7,
    });
    expect(save).toEqual({
      person: 'girl',
      skin: 'tan',
      wardrobe: 'western',
      outfits: {
        girl: {
          western: { bottom: worn(trousers) },
          'south-indian': { neck: worn(necklace) },
          japanese: { over: worn(haori) },
        },
        boy: { western: { top: worn(shirt) }, japanese: { over: worn(haori) } },
      },
      looks: [{ ...B, id: 4 }],
      nextId: 7,
    });
  });

  it('drops what the person is not offered and opens where something is still on', () => {
    const save = loadRaw({
      draft: { person: 'girl', skin: 'tan', outfit: { neck: worn(tie), over: worn(haori) } },
      otherOutfit: { full: worn(gown) },
    });
    expect(save.outfits).toEqual({ girl: { japanese: { over: worn(haori) } }, boy: {} });
    expect(save.wardrobe).toBe('japanese');
  });

  it('gives the other outfit to the girl when the draft is the boy', () => {
    const save = loadRaw({ draft: A, otherOutfit: B.outfit });
    expect(save).toMatchObject({
      person: 'boy',
      skin: 'deep',
      outfits: { girl: { western: B.outfit }, boy: { western: A.outfit } },
    });
  });

  it('loads a save from before each person had an outfit', () => {
    const save = loadRaw({ looks: [{ ...B, id: 1 }], draft: A, nextId: 2 });
    expect(save.looks).toEqual([{ ...B, id: 1 }]);
    expect(save.outfits).toEqual({ girl: {}, boy: { western: A.outfit } });
  });

  it('checks the draft and the other outfit like any other', () => {
    for (const junk of [null, 'text', 7, [], { top: 5 }, { top: { id: 'gone', color: '#fff' } }]) {
      const save = loadRaw({ draft: A, otherOutfit: junk });
      expect(save.outfits).toEqual({ girl: {}, boy: { western: A.outfit } });
      expect(loadRaw({ draft: { outfit: junk } })).toEqual({ ...FRESH, looks: [], nextId: 1 });
    }
  });

  it('keeps mixed looks, and clothes not offered to their person, as they were', () => {
    const outfit = { top: worn(shirt), neck: worn(tie), over: worn(haori) };
    const looks = [look(outfit, { skin: 'light' }), look({ bottom: worn(trousers) })];
    const stored = looks.map((entry, i) => ({ ...entry, id: 2 - i }));
    expect(loadRaw({ looks: stored, draft: null, otherOutfit: {}, nextId: 3 }).looks).toEqual(
      stored,
    );
  });

  it('is written back in the new form only', () => {
    const storage = memoryBoardStorage({
      [DRESS_UP_KEY]: JSON.stringify({ looks: [], draft: A, otherOutfit: B.outfit, nextId: 1 }),
    });
    addLook(storage, A);
    const stored = JSON.parse(storage.getItem(DRESS_UP_KEY)!);
    expect(Object.keys(stored).sort()).toEqual(
      ['looks', 'nextId', 'outfits', 'person', 'skin', 'wardrobe'].sort(),
    );
    expect(stored.outfits).toEqual({ girl: { western: B.outfit }, boy: { western: A.outfit } });
  });
});

describe('damaged saves', () => {
  it('drops pieces from another wardrobe or not offered to the person', () => {
    const on = ({ id, colors }: Piece) => ({ id, color: colors[0] });
    const { outfits } = loadRaw({
      outfits: {
        girl: { western: { full: on(saree), top: on(shirt), neck: on(tie) }, japanese: B.outfit },
        boy: { western: { full: on(gown), bottom: on(trousers) } },
      },
    });
    expect(outfits).toEqual({
      girl: { western: { top: on(shirt) } },
      boy: { western: { bottom: on(trousers) } },
    });
  });

  it('survives any junk in the outfits', () => {
    const fresh = { ...FRESH, looks: [], nextId: 1 };
    const long = 'x'.repeat(1_000_000);
    for (const junk of [null, 'text', 7, 1e308, true, [], [[]], {}, long, { top: junkPiece() }]) {
      expect(loadRaw({ outfits: junk })).toEqual(fresh);
      expect(loadRaw({ outfits: { girl: junk, boy: junk } })).toEqual(fresh);
      expect(loadRaw({ outfits: { girl: { western: junk } } })).toEqual(fresh);
      expect(loadRaw({ outfits: { girl: { western: { top: junk } } } })).toEqual(fresh);
      expect(loadRaw({ ...fresh, person: junk, skin: junk, wardrobe: junk })).toEqual(fresh);
    }
    expect(loadRaw({ outfits: { girl: { mars: A.outfit }, cat: { western: A.outfit } } })).toEqual(
      fresh,
    );
  });

  it('is not fooled by keys every object has', () => {
    const shirtOn = JSON.stringify(inShirt().outfit);
    for (const key of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      for (const outfits of [
        `{"${key}":{"western":${shirtOn}}}`,
        `{"girl":{"${key}":${shirtOn}}}`,
        `{"girl":{"western":{"${key}":{"id":"${key}","color":"${key}"}}}}`,
      ]) {
        const raw = `{"wardrobe":"${key}","person":"${key}","outfits":${outfits}}`;
        const save = loadSave(memoryBoardStorage({ [DRESS_UP_KEY]: raw }));
        expect(save).toEqual({ ...FRESH, looks: [], nextId: 1 });
      }
    }
    expect({}).not.toHaveProperty('western');
  });

  it('checks colours in the outfits', () => {
    const top = { id: shirt.id, color: '"/><script>' };
    expect(loadRaw({ outfits: { boy: { western: { top } } } }).outfits.boy).toEqual({
      western: { top: { id: shirt.id, color: shirt.colors[0] } },
    });
  });

  it.each(['{nope', 'null', '[]', '{"looks":7}'])('starts fresh from %s', (raw) =>
    expect(loadSave(memoryBoardStorage({ [DRESS_UP_KEY]: raw }))).toEqual({
      ...FRESH,
      looks: [],
      nextId: 1,
    }),
  );

  it('drops unknown pieces and looks left with nothing', () => {
    const sneakersOn = { id: sneakers.id, color: sneakers.colors[1] };
    expect(loadOutfit({ top: { id: 'gone', color: '#fff' }, shoes: sneakersOn })).toEqual({
      shoes: sneakersOn,
    });
    expect(loadOutfit({ top: { id: 'gone', color: '#fff' } })).toBeUndefined();
  });

  it.each(['"/><script>', trousers.colors[0], 7, null, undefined, [shirt.colors[1]]])(
    'turns the unlisted colour %j into the first one, in looks and the draft',
    (color) => {
      const outfit = { top: { id: shirt.id, color } };
      const fixed = { top: { id: shirt.id, color: shirt.colors[0] } };
      expect(loadOutfit(outfit)).toEqual(fixed);
      expect(loadRaw({ draft: { outfit } }).outfits.girl).toEqual({ western: fixed });
    },
  );

  it('turns an unknown person or skin into the defaults', () => {
    const { outfit } = B;
    for (const odd of ['toString', 5, null, ['boy']]) {
      const save = loadRaw({ looks: [{ id: 1, person: odd, skin: odd, outfit }] });
      expect(save.looks).toEqual([{ id: 1, person: 'girl', skin: 'brown', outfit }]);
    }
  });

  it('never wears a top with a full outfit, and puts pieces in their own slot', () => {
    const top = { id: shirt.id, color: shirt.colors[0] };
    const full = { id: gown.id, color: gown.colors[0] };
    expect(loadOutfit({ top, full })).toEqual({ full });
    expect(loadOutfit({ hair: top })).toEqual({ top });
  });

  it('survives non-objects anywhere', () => {
    for (const junk of [null, 'text', 7, true, []]) {
      const save = loadRaw({
        looks: [junk, { id: 1, outfit: junk }, { id: 2, outfit: { top: junk } }, { ...A, id: 3 }],
        draft: junk,
      });
      expect(save).toEqual({ ...FRESH, looks: [{ ...A, id: 3 }], nextId: 4 });
    }
  });

  it('keeps the next id above every look id', () => {
    const looks = [
      { ...A, id: 9 },
      { ...B, id: 4 },
    ];
    for (const nextId of [undefined, 3, -1, 9.5, 'x']) {
      expect(loadRaw({ looks, nextId }).nextId).toBe(10);
    }
    expect(loadRaw({ looks, nextId: 20 }).nextId).toBe(20);
  });

  it('gives looks with a missing, bad or repeated id one of their own', () => {
    const looks = [{ ...A, id: 5 }, { ...B, id: 5 }, { ...A, id: 'x' }, B];
    const save = loadRaw({ looks });
    expect(save.looks.map(({ id }) => id)).toEqual([5, 6, 7, 8]);
    expect(save.nextId).toBe(9);
  });

  it('loads past any amount of junk', () => {
    const junk = Array.from({ length: 300_000 }, () => ({}));
    expect(loadRaw({ looks: [...junk, { ...A, id: 3 }] })).toEqual({
      ...FRESH,
      looks: [{ ...A, id: 3 }],
      nextId: 4,
    });
  });

  it('loads the first looks up to the limit, with the next id above them all', () => {
    const looks = Array.from({ length: LOOK_LIMIT + 12 }, (_, i) => ({ ...A, id: i + 1 }));
    const save = loadRaw({ looks });
    expect(save.looks).toEqual(looks.slice(0, LOOK_LIMIT));
    expect(save.nextId).toBe(LOOK_LIMIT + 13);
  });

  it('keeps ids apart when the stored ones are huge', () => {
    const huge = Number.MAX_SAFE_INTEGER;
    const storage = memoryBoardStorage({
      [DRESS_UP_KEY]: JSON.stringify({ looks: [{ ...A, id: huge }], nextId: huge }),
    });
    addLook(storage, B);
    addLook(storage, inShirt());
    expect(loadSave(storage).looks.map(({ id }) => id)).toEqual([3, 2, 1]);
  });
});

describe('the board card', () => {
  it('counts saved looks, and stays played once a look was ever saved', () => {
    const storage = memoryBoardStorage();
    const card = () => ({
      played: hasPlayed(DRESS_UP, storage),
      stats: DRESS_UP.cardStats(storage),
      standing: DRESS_UP.standing(storage),
    });
    const saved = (value: string) => [{ label: 'Looks saved', value }];

    expect(card()).toEqual({ played: false, stats: saved('0'), standing: null });
    addLook(storage, A);
    expect(card()).toEqual({ played: true, stats: saved('1'), standing: null });
    removeLook(storage, 1);
    expect(card()).toEqual({ played: true, stats: saved('0'), standing: null });
  });

  it('is not played by an outfit in progress alone', () => {
    const storage = memoryBoardStorage();
    saveDraft(storage, DRAFT);
    expect(hasPlayed(DRESS_UP, storage)).toBe(false);
  });
});
