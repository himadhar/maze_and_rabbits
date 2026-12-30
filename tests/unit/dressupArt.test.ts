import { describe, expect, it } from 'vitest';
import { against, contrast, GOLD, INK, OUTLINE_WIDTH, SKIN_TONES } from '@/dressup/art';
import { findPiece, WARDROBES, wardrobeTabs } from '@/dressup/catalog';
import { DOLL_VIEWBOX, dollMarkup, lookSvg, pieceMarkup, thumbSvg } from '@/dressup/doll';
import { piecesFor } from '@/dressup/logic';
import { colorsMarkup, startMarkup, tileMarkup } from '@/dressup/markup';
import type { GroupId, Look, Outfit, Person, Piece, SkinTone, Wardrobe } from '@/dressup/types';

const all = WARDROBES.flatMap((w) => w.pieces);

const look = (outfit: Outfit = {}, over: Partial<Look> = {}): Look => ({
  person: 'girl',
  skin: 'brown',
  outfit,
  ...over,
});

/** An outfit wearing these pieces in their default colours, put on in this order. */
const wearing = (...ids: string[]): Outfit =>
  Object.fromEntries(
    ids.map((id) => {
      const piece = findPiece(id)!;
      return [piece.slot, { id, color: piece.colors[0] }];
    }),
  );

/** Someone who can wear this piece. */
const wearer = ({ who }: Piece): Person => (who === 'both' ? 'girl' : who);

/** The corners and curve ends and handles of a path written with M, L, H, V, Q and Z. */
function pathPoints(d: string): [number, number][] {
  const points: [number, number][] = [];
  let [x, y] = [0, 0];
  for (const [, command, rest] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const numbers = [...rest.matchAll(/-?[\d.]+/g)].map(Number);
    if (!'MLHVQZ'.includes(command)) throw new Error(`Cannot read ${command} in ${d}`);
    if (command === 'H' || command === 'V') {
      for (const n of numbers) {
        [x, y] = command === 'H' ? [n, y] : [x, n];
        points.push([x, y]);
      }
    } else {
      for (let i = 0; i < numbers.length; i += 2) {
        [x, y] = [numbers[i], numbers[i + 1]];
        points.push([x, y]);
      }
    }
  }
  return points;
}

const wornSlots = (markup: string) =>
  [...markup.matchAll(/data-dress-worn="([^"]+)"/g)].map((match) => match[1]);

describe('every wardrobe', () => {
  it('ids are unique', () => expect(new Set(all.map((x) => x.id)).size).toBe(all.length));

  it.each(all)('$id draws in every colour', (piece) => {
    expect(piece.colors.length).toBeGreaterThanOrEqual(4);
    expect(piece.colors.length).toBeLessThanOrEqual(12);
    expect(new Set(piece.colors).size).toBe(piece.colors.length);
    for (const c of piece.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    for (const person of ['girl', 'boy'] as const) {
      const drawings = piece.colors.map((c) => piece.draw(c, person));
      for (const d of drawings) expect(d).not.toMatch(/undefined|NaN|null/);
      expect(new Set(drawings).size).toBe(piece.colors.length); // every colour is visible
    }
  });

  it.each(WARDROBES)('$name fits the tray and can dress both people', (w) => {
    for (const person of ['girl', 'boy'] as const) {
      const slots = piecesFor(w, person).map((x) => x.slot);
      expect(slots.length).toBeLessThanOrEqual(9);
      expect(slots.includes('full') || (slots.includes('top') && slots.includes('bottom'))).toBe(
        true,
      );
    }
  });

  it.each(WARDROBES)('$name prefixes its piece ids', (w) => {
    for (const { id } of w.pieces) expect(id.startsWith(`${w.id}-`)).toBe(true);
  });
});

describe('Western', () => {
  const western = WARDROBES.find(({ id }) => id === 'western')!;
  const ids = (person: Look['person']) =>
    piecesFor(western, person).map(({ id }) => id.replace('western-', ''));

  it('offers each person their pieces in tray order', () => {
    const shared = ['shirt', 'sweater', 'jacket', 'trousers', 'sneakers'];
    expect(ids('girl')).toEqual([...shared, 'skirt', 'dress', 'sun-hat']);
    expect(ids('boy')).toEqual([...shared, 'shorts', 'tie', 'cap']);
  });

  it('puts a band on the sun hat that shows clearly in every colour', () => {
    const { colors, draw } = findPiece('western-sun-hat')!;
    for (const color of colors) {
      const fills = [...draw(color, 'girl').matchAll(/ fill="(#[^"]+)"/g)].map(([, fill]) => fill);
      const band = fills.find((fill) => fill !== color)!;
      expect(contrast(color, band), `${band} on ${color}`).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(western.pieces)('$id comes in 12 colours', ({ colors }) =>
    expect(colors).toHaveLength(12),
  );
});

describe('South Indian', () => {
  const south = WARDROBES.find(({ id }) => id === 'south-indian')!;
  const ids = (person: Look['person']) =>
    piecesFor(south, person).map(({ id }) => id.replace('south-indian-', ''));

  it('has six pieces for the girl and five for the boy', () => {
    expect(findPiece('south-indian-kasavu-saree')?.slot).toBe('full');
    expect([...ids('girl')].sort()).toEqual([
      'jasmine',
      'kasavu-saree',
      'necklace',
      'pattu-pavadai',
      'sandals',
      'silk-saree',
    ]);
    expect([...ids('boy')].sort()).toEqual(['angavastram', 'jubba', 'mundu', 'sandals', 'shirt']);
  });

  it('comes in 12 colours each, but jasmine only in the few it has', () => {
    for (const { id, colors } of south.pieces) {
      if (id === 'south-indian-jasmine') expect(colors.length).toBeGreaterThanOrEqual(4);
      else expect(colors, id).toHaveLength(12);
    }
  });

  it('keeps the cloth of a kasavu saree the same in every colour', () => {
    const { colors, draw } = findPiece('south-indian-kasavu-saree')!;
    const cloth = (color: string) => draw(color, 'girl').replaceAll(color, 'blouse');
    for (const color of colors) expect(cloth(color)).toBe(cloth(colors[0]));
  });

  it('breaks a name too long for the smallest tiles only on its tile', () => {
    const angavastram = findPiece('south-indian-angavastram')!;
    const [color] = angavastram.colors;
    expect(angavastram.name).toBe('Angavastram');
    expect(tileMarkup(angavastram, color, 'boy', false, false)).toContain('>Anga\u00advastram<');
    expect(colorsMarkup(angavastram, color)).toContain('>Angavastram colour<');
  });
});

describe('Japanese', () => {
  const japanese = WARDROBES.find(({ id }) => id === 'japanese');
  const ids = (person: Look['person']) =>
    piecesFor(japanese!, person).map(({ id }) => id.replace('japanese-', ''));

  it('has eight pieces for the girl and seven for the boy', () => {
    const shared = ['geta', 'hakama-outfit', 'haori', 'jinbei-shorts', 'jinbei-top'];
    expect([...ids('girl')].sort()).toEqual([...shared, 'hair-flower', 'kimono', 'yukata'].sort());
    expect([...ids('boy')].sort()).toEqual([...shared, 'happi-coat', 'mens-kimono'].sort());
  });

  it('has jackets to wear over the rest and hakama that are a whole outfit', () => {
    expect(findPiece('japanese-haori')?.slot).toBe('over');
    expect(findPiece('japanese-happi-coat')?.slot).toBe('over');
    expect(findPiece('japanese-hakama-outfit')?.slot).toBe('full');
  });

  it.each<[string, Person]>([
    ['kimono', 'girl'],
    ['yukata', 'girl'],
    ['hakama-outfit', 'girl'],
    ['hakama-outfit', 'boy'],
    ['mens-kimono', 'boy'],
    ['jinbei-top', 'girl'],
  ])('closes the %s of the %s with the left side on top, like a "y"', (id, person) => {
    const markup = findPiece(`japanese-${id}`)!.draw('#d63a34', person);
    // Both collars start beside the neck, on the viewer's left and right.
    const fromLeft = markup.lastIndexOf('M88.0 0.5 ');
    const fromRight = markup.indexOf('M112.0 0.5 ');
    expect(fromLeft).toBeGreaterThan(-1);
    expect(fromRight).toBeGreaterThan(fromLeft); // drawn later, so on top
    const [, end] = /L([\d.]+) /.exec(markup.slice(fromRight))!;
    expect(Number(end)).toBeLessThan(90);
  });

  it.each<[string, Person]>([
    ['kimono', 'girl'],
    ['yukata', 'girl'],
    ['mens-kimono', 'boy'],
    ['jinbei-top', 'boy'],
  ])("shows the front edge of the %s of the %s on the viewer's left", (id, person) => {
    const markup = findPiece(`japanese-${id}`)!.draw('#d63a34', person);
    // The edge is the only long ink line running down the front; sleeves come in mirrored pairs.
    const edges = [...markup.matchAll(/<path d="([^"]+)" fill="none" stroke="([^"]+)"/g)]
      .filter(([, , stroke]) => stroke === INK)
      .map(([, d]) => pathPoints(d))
      .filter((points) => {
        const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
        return Math.max(...ys) - Math.min(...ys) >= 40 && Math.max(...xs) - Math.min(...xs) <= 10;
      });
    expect(edges).toHaveLength(1);
    for (const [x] of edges[0]) expect(x).toBeLessThan(90);
  });

  it('ties the hakama lower on the boy than on the girl, everywhere', () => {
    const hakama = findPiece('japanese-hakama-outfit')!;
    const [color] = hakama.colors;
    const [girl, boy] = (['girl', 'boy'] as const).map((person) => hakama.draw(color, person));
    expect(girl).not.toBe(boy);
    for (const [person, own, other] of [
      ['girl', girl, boy],
      ['boy', boy, girl],
    ] as const) {
      const worn = dollMarkup(look(wearing(hakama.id), { person }));
      expect(worn).toContain(own);
      expect(worn).not.toContain(other);
      const shapes = (markup: string) => [...markup.matchAll(/ d="[^"]+"/g)].map(String);
      expect(shapes(tileMarkup(hakama, color, person, false, false))).toEqual(shapes(own));
    }
  });

  it.each(['haori', 'happi-coat'])('lays the collar of the %s flat on the shoulders', (id) => {
    const markup = findPiece(`japanese-${id}`)!.draw('#d63a34', 'boy');
    const paths = [...markup.matchAll(/<path d="([^"]+)"/g)].map(([, d]) => pathPoints(d));
    // The collar is the shape that passes behind the neck.
    const collars = paths.filter((path) => path.some(([x, y]) => Math.abs(x - 100) < 9 && y < 0));
    expect(collars).toHaveLength(1);
    const [points] = collars;
    // It lies on both shoulders and runs down both sides.
    expect(points.filter(([x]) => x < 100).length).toBe(points.filter(([x]) => x > 100).length);
    expect(Math.max(...points.map(([, y]) => y))).toBeGreaterThan(130);
    for (const [x, y] of points) {
      // Only a low strip behind the neck, under the chin, comes above the shoulders.
      const behindNeck = Math.abs(x - 100) <= 9;
      expect(y, `${x} ${y}`).toBeGreaterThanOrEqual(behindNeck ? -7 : -4);
    }
  });

  it('comes in 12 colours each', () => {
    for (const { id, colors } of japanese!.pieces) expect(colors, id).toHaveLength(12);
  });
});

describe('the start screen', () => {
  const worn = (person: Person) =>
    startMarkup(look({}, { person }))
      .split('data-dress-wardrobe="')
      .slice(1)
      .map((card) => [card.slice(0, card.indexOf('"')), wornSlots(card)]);

  it('shows the kimono of the girl without a haori over it', () => {
    expect(worn('girl')).toContainEqual(['japanese', ['shoes', 'full', 'hair']]);
    expect(worn('boy')).toContainEqual(['japanese', ['shoes', 'full', 'over']]);
  });
});

describe('against', () => {
  it('keeps the first detail colour that shows on the cloth', () => {
    expect(against('#c94f3d', '#ffffff', '#000000')).toBe('#ffffff');
    expect(against('#fff6de', '#ffffff', '#000000')).toBe('#000000');
  });

  it('settles for the last one when none shows', () =>
    expect(against('#ffffff', '#ffffff', '#fffdf5')).toBe('#fffdf5'));
});

describe('dollMarkup', () => {
  it('always draws the vest and shorts, and nothing worn for an empty outfit', () => {
    const markup = dollMarkup(look());
    expect(markup).toContain('data-dress-base="vest"');
    expect(markup).toContain('data-dress-base="shorts"');
    expect(wornSlots(markup)).toEqual([]);
  });

  it('draws the girl and the boy differently', () =>
    expect(dollMarkup(look())).not.toBe(dollMarkup(look({}, { person: 'boy' }))));

  it.each(Object.keys(SKIN_TONES) as SkinTone[])('uses the %s skin tone', (skin) =>
    expect(dollMarkup(look({}, { skin }))).toContain(SKIN_TONES[skin]),
  );

  it('layers worn pieces the same way whatever order they were put on', () => {
    const ids = [
      'western-cap',
      'western-tie',
      'western-shirt',
      'western-trousers',
      'western-sneakers',
    ];
    const markup = dollMarkup(look(wearing(...ids)));
    expect(wornSlots(markup)).toEqual(['shoes', 'bottom', 'top', 'neck', 'hair']);
    expect(dollMarkup(look(wearing(...ids.reverse())))).toBe(markup);
  });

  it('layers a full outfit under what goes round the neck and over it', () => {
    const ids = [
      'south-indian-angavastram',
      'south-indian-jasmine',
      'south-indian-necklace',
      'south-indian-silk-saree',
      'south-indian-sandals',
    ];
    const markup = dollMarkup(look(wearing(...ids)));
    expect(wornSlots(markup)).toEqual(['shoes', 'full', 'neck', 'over', 'hair']);
  });

  it('draws a worn piece in its chosen colour', () => {
    const shirt = findPiece('western-shirt')!;
    const markup = dollMarkup(look({ top: { id: shirt.id, color: shirt.colors[1] } }));
    expect(markup).toContain(pieceMarkup(shirt, shirt.colors[1], 'girl'));
  });

  it('skips a piece it does not know', () =>
    expect(dollMarkup(look({ top: { id: 'nope', color: '#ffffff' } }))).toBe(dollMarkup(look())));
});

describe('pictures', () => {
  it('a look is a whole svg of the dressed person', () => {
    const dressed = look(wearing('western-dress'));
    expect(lookSvg(dressed)).toMatch(/^<svg [^>]*>.*<\/svg>$/s);
    expect(lookSvg(dressed)).toContain(`viewBox="${DOLL_VIEWBOX}"`);
    expect(lookSvg(dressed)).toContain(dollMarkup(dressed));
  });

  it.each(all)('$id has a thumbnail', (piece) => {
    const svg = thumbSvg(piece, piece.colors[0], wearer(piece));
    expect(svg).toMatch(/^<svg [^>]*viewBox="[-\d. ]+"[^>]*>.*<\/svg>$/s);
    const shapes = (markup: string) => [...markup.matchAll(/ d="[^"]+"/g)].map(String);
    expect(shapes(svg)).toEqual(shapes(piece.draw(piece.colors[0], wearer(piece))));
  });

  /** The colour and width of every stroke, whatever order its attributes are in. */
  const strokes = (markup: string) =>
    [...markup.matchAll(/<[^>]*\sstroke-width="([\d.]+)"[^>]*>/g)].map(([tag, width]) => ({
      color: /\sstroke="([^"]+)"/.exec(tag)![1],
      width: Number(width),
    }));
  /** The thickest ink line of an ordinary outline, against the side of the frame it fills. */
  const outlineShare = (id: string) => {
    const piece = findPiece(id)!;
    const svg = thumbSvg(piece, piece.colors[0], wearer(piece));
    const [width, height] = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/
      .exec(svg)!
      .slice(1)
      .map(Number);
    const drawn = strokes(piece.draw(piece.colors[0], wearer(piece)));
    const outline = drawn.findIndex((line) => line.color === INK && line.width === OUTLINE_WIDTH);
    // A tile is as wide for its height as the frame of a top.
    return strokes(svg)[outline].width / Math.max(width / 144, height / 134);
  };

  it.each([
    'western-dress',
    'western-sneakers',
    'western-sun-hat',
    'south-indian-silk-saree',
    'south-indian-sandals',
    'south-indian-necklace',
    'japanese-kimono',
    'japanese-geta',
  ])('gives %s outlines as thick as those of a shirt', (id) =>
    expect(outlineShare(id)).toBeCloseTo(outlineShare('western-shirt'), 1),
  );

  it.each(all)('$id keeps the size of its coloured lines in the thumbnail', (piece) => {
    const coloured = (markup: string) => strokes(markup).filter(({ color }) => color !== INK);
    for (const color of piece.colors) {
      expect(coloured(thumbSvg(piece, color, wearer(piece)))).toEqual(
        coloured(piece.draw(color, wearer(piece))),
      );
    }
  });

  it('thins only the rim of a necklace, not its chain', () => {
    const piece = findPiece('south-indian-necklace')!;
    const [rim, chain] = strokes(thumbSvg(piece, piece.colors[0], wearer(piece)));
    expect(chain).toEqual({ color: GOLD, width: 7 });
    expect(rim.width).toBeGreaterThan(chain.width + 2);
    expect(rim.width).toBeLessThan(chain.width + 2 * OUTLINE_WIDTH);
  });
});

describe('findPiece', () => {
  it('finds a piece by id', () => expect(findPiece('western-tie')?.name).toBe('Tie'));
  it('returns undefined for an unknown id', () => expect(findPiece('nope')).toBeUndefined());
});

describe('wardrobeTabs', () => {
  const box = (id: string, name: string, group: GroupId): Wardrobe => ({
    id,
    name,
    group,
    pieces: [],
  });
  const western = box('western', 'Western wear', 'western');
  const south = box('south', 'South Indian', 'indian');
  const north = box('north', 'North Indian', 'indian');

  it('labels a group of one with its wardrobe and offers no regions', () =>
    expect(wardrobeTabs([western, south], 'south')).toEqual({
      groups: [
        { id: 'western', label: 'Western wear', active: false, firstWardrobeId: 'western' },
        { id: 'indian', label: 'South Indian', active: true, firstWardrobeId: 'south' },
      ],
      regions: [],
    }));

  it('labels a bigger group with its own name and lists its regions', () =>
    expect(wardrobeTabs([western, south, north], 'north')).toEqual({
      groups: [
        { id: 'western', label: 'Western wear', active: false, firstWardrobeId: 'western' },
        { id: 'indian', label: 'Indian', active: true, firstWardrobeId: 'south' },
      ],
      regions: [
        { id: 'south', label: 'South Indian', active: false },
        { id: 'north', label: 'North Indian', active: true },
      ],
    }));

  it('shows regions only while their group is open', () =>
    expect(wardrobeTabs([western, south, north], 'western').regions).toEqual([]));
});
