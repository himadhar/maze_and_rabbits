import { describe, expect, it } from 'vitest';
import { WARDROBES } from '@/dressup/catalog';
import { isEmpty, piecesFor, recolour, sameLook, surprise, takeOff, wear } from '@/dressup/logic';
import type { Look, Outfit, Person, Piece, Slot, Wardrobe } from '@/dressup/types';

const p = (id: string, slot: Slot, who: Person | 'both' = 'both'): Piece => ({
  id,
  name: id,
  slot,
  who,
  colors: ['#111111', '#222222'],
  draw: () => '',
});

const shirt = p('shirt', 'top');
const sweater = p('sweater', 'top');
const skirt = p('skirt', 'bottom');
const dress = p('dress', 'full');
const haori = p('haori', 'over');
const tie = p('tie', 'neck');

const put = (...pieces: Piece[]) =>
  pieces.reduce<Outfit>((outfit, piece) => wear(outfit, piece, piece.colors[0]), {});

const wardrobe = (...pieces: Piece[]): Wardrobe => ({
  id: 'test',
  name: 'Test',
  group: 'western',
  pieces,
});

/** Small linear congruential generator, so every run sees the same rolls. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32;
    return state / 2 ** 32;
  };
}

describe('dressing rules', () => {
  it('a top replaces the top and leaves the bottom', () => {
    const outfit = put(shirt, skirt, sweater);
    expect(Object.keys(outfit).sort()).toEqual(['bottom', 'top']);
    expect(outfit.top?.id).toBe('sweater');
  });

  it('a full outfit takes off top and bottom only', () =>
    expect(Object.keys(put(shirt, skirt, haori, tie, dress)).sort()).toEqual([
      'full',
      'neck',
      'over',
    ]));

  it.each([shirt, skirt])('a top or bottom takes off a full outfit ($id)', (piece) => {
    const outfit = put(dress, piece);
    expect(outfit.full).toBeUndefined();
    expect(outfit[piece.slot]?.id).toBe(piece.id);
  });

  it('a removed full outfit does not bring old clothes back', () =>
    expect(takeOff(put(shirt, skirt, dress), 'full')).toEqual({}));

  it('does not mutate', () => {
    const before = put(shirt);
    wear(before, dress, '#111111');
    takeOff(before, 'top');
    recolour(before, 'shirt', '#222222');
    expect(before).toEqual({ top: { id: 'shirt', color: '#111111' } });
  });

  it('recolours a worn piece and ignores one that is not worn', () => {
    expect(recolour(put(shirt), 'shirt', '#222222').top?.color).toBe('#222222');
    expect(recolour(put(shirt), 'skirt', '#222222')).toEqual(put(shirt));
  });

  it('is empty only with nothing on', () => {
    expect(isEmpty({})).toBe(true);
    expect(isEmpty(put(tie))).toBe(false);
    expect(isEmpty(takeOff(put(tie), 'neck'))).toBe(true);
  });
});

describe('sameLook', () => {
  const look = (outfit: Outfit): Look => ({ person: 'girl', skin: 'tan', outfit });
  const base = look(put(shirt, skirt));

  it('ignores the order pieces were put on', () =>
    expect(sameLook(base, look(put(skirt, shirt)))).toBe(true));

  it.each<[string, Look]>([
    ['person', { ...base, person: 'boy' }],
    ['skin', { ...base, skin: 'deep' }],
    ['colour', look(recolour(base.outfit, 'shirt', '#222222'))],
    ['piece', look(put(sweater, skirt))],
    ['extra piece', look(put(shirt, skirt, tie))],
  ])('differs by %s', (_what, other) => {
    expect(sameLook(base, other)).toBe(false);
    expect(sameLook(other, base)).toBe(false);
  });
});

describe('piecesFor', () => {
  it("returns shared pieces plus the person's own, in wardrobe order", () => {
    const box = wardrobe(
      p('a', 'top', 'girl'),
      p('b', 'top'),
      p('c', 'top', 'boy'),
      p('d', 'over'),
    );
    expect(piecesFor(box, 'girl').map(({ id }) => id)).toEqual(['a', 'b', 'd']);
    expect(piecesFor(box, 'boy').map(({ id }) => id)).toEqual(['b', 'c', 'd']);
  });
});

describe('surprise', () => {
  const extras = [
    p('shoes', 'shoes'),
    tie,
    haori,
    p('bow', 'hair', 'girl'),
    p('cap', 'hair', 'boy'),
  ];
  const mixed = wardrobe(
    shirt,
    sweater,
    skirt,
    p('trousers', 'bottom', 'boy'),
    dress,
    p('gown', 'full', 'girl'),
    ...extras,
  );
  const fullOnly = wardrobe(dress, p('gown', 'full', 'girl'), ...extras);
  const pairOnly = wardrobe(shirt, skirt, ...extras);

  function rolls(box: Wardrobe, person: Person): Outfit[] {
    const rng = seeded(7);
    return Array.from({ length: 200 }, () => surprise(box, person, rng));
  }

  describe.each<[string, Wardrobe]>([
    ['mixed', mixed],
    ['full outfits only', fullOnly],
    ['tops and bottoms only', pairOnly],
  ])('%s wardrobe', (_name, box) => {
    it.each<Person>(['girl', 'boy'])('always dresses the %s properly', (person) => {
      const allowed = new Map(piecesFor(box, person).map((piece) => [piece.id, piece]));
      for (const outfit of rolls(box, person)) {
        if (outfit.full) {
          expect(outfit.top).toBeUndefined();
          expect(outfit.bottom).toBeUndefined();
        } else {
          expect(outfit.top).toBeDefined();
          expect(outfit.bottom).toBeDefined();
        }
        expect(outfit.shoes).toBeDefined();
        for (const [slot, worn] of Object.entries(outfit)) {
          const piece = allowed.get(worn.id);
          expect(piece?.slot).toBe(slot);
          expect(piece?.colors).toContain(worn.color);
        }
      }
    });
  });

  it('picks full outfits, pairs and each extra about half the time', () => {
    const outfits = rolls(mixed, 'girl');
    for (const slot of ['full', 'top', 'neck', 'over', 'hair'] as const) {
      const count = outfits.filter((outfit) => outfit[slot]).length;
      expect(count, slot).toBeGreaterThan(70);
      expect(count, slot).toBeLessThan(130);
    }
  });

  it('copes with a wardrobe that has no shoes or extras', () =>
    expect(surprise(wardrobe(dress), 'girl', () => 0)).toEqual(put(dress)));

  it.each(WARDROBES)('can pick every colour of every piece in $name', (box) => {
    const rng = seeded(11);
    const seen = new Set<string>();
    for (let i = 0; i < 4000; i += 1) {
      const outfit = surprise(box, i % 2 ? 'girl' : 'boy', rng);
      for (const { id, color } of Object.values(outfit)) seen.add(`${id} ${color}`);
    }
    const offered = box.pieces.flatMap(({ id, colors }) => colors.map((c) => `${id} ${c}`));
    expect([...seen].sort()).toEqual(offered.sort());
  });
});
