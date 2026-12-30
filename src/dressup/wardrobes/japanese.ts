import {
  against,
  both,
  CLOTH,
  CREAM,
  dots,
  GOLD,
  INK,
  limb,
  mark,
  patch,
  shade,
  shape,
} from '../art';
import type { Point } from '../art';
import type { Person, Wardrobe } from '../types';

const { white, yellow, orange, red, pink, magenta, purple, lilac } = CLOTH;
const { navy, blue, sky, teal, green, lime, brown, charcoal } = CLOTH;

const BRIGHT_GOLD = '#ffd76a';
const SILVER_GREY = '#dfe3e8';
/** Colours of cotton and indigo for summer clothes. */
const INDIGO = '#2f4a80';
const GREY = '#9aa3ad';
/** The bare paulownia wood of geta. */
const WOOD = '#d9a869';

/**
 * Everything that wraps closes with the wearer's left side on top, so the viewer sees the collar
 * run from the upper right to the lower left, like a "y". The other way round is only for the
 * dead: never mirror a wrapped piece, and draw it with `wrap`.
 */

/** One edge of the collar, `inset` away from the skin, from the neck down to `end`. */
function collarEdge(inset: number, [endX, endY]: Point): Point[] {
  const [dx, dy] = [inset * 0.894, inset * 0.447];
  return [
    [112 + inset, 0.5 + inset * 0.55],
    [103 + dx, 14.5 + dy],
    [97 + dx, 26 + dy],
    [endX + inset * 1.12, endY],
  ];
}

/** Where the collar underneath ends, out of sight below the panel on top. */
const UNDER_END: Point = [82, 56];

/** A strip of the collar between two insets. The one underneath runs the other way. */
function collar(fill: string, from: number, to: number, end: Point, under = false): string {
  const at = ([x, y]: Point) => `${(under ? 200 - x : x).toFixed(1)} ${y.toFixed(1)}`;
  const [a, b] = [from, to].map((inset) =>
    collarEdge(inset, under ? UNDER_END : end).map((point) => at(point)),
  );
  return shape(`M${a[0]} Q${a[1]} ${a[2]} L${a[3]} L${b[3]} L${b[2]} Q${b[1]} ${b[0]} Z`, fill);
}

/**
 * The crossed collars over a body that is already drawn. `end` is where the inner edge of the
 * one on top meets a belt or tie; `lining` is the collar of the under-kimono, if one shows.
 */
function wrap(c: string, end: Point, lining?: string): string {
  const side = (under: boolean) =>
    (lining ? collar(lining, 0, 5, end, under) : '') + collar(c, lining ? 4.5 : 0, 13, end, under);
  const [neck, bend, chest, low] = collarEdge(8, end).map((point) => point.join(' '));
  // The upper panel, which hides the collar that runs under it.
  const panel = patch(`M${neck} Q${bend} ${chest} L${low} H129.6 V44 L132 18 Z`, c);
  return side(true) + panel + side(false);
}

/**
 * The left sleeve of a kimono with the arm hanging down: the hand comes out at the wrist and the
 * rest of the sleeve hangs beside the body to height `drop`, with its outer corner at `corner`.
 * Draw it before the body.
 */
const hangingSleeve = (c: string, drop: number, corner = 54): string =>
  shape(
    `M84 4 L68 10 Q55 15 52 30 L36 103 L59 109 L57 124 L${corner} ${drop - 5} Q68 ${drop + 2} 82 ${drop} L84 34 Z`,
    c,
  ) + mark('M59 109 L63 78', INK, 1.4);

/** A kimono's body: straight from the shoulders and a little narrower at the hem. */
const ROBE =
  'M84 4 L100 22 L116 4 L134 14 Q138 24 131 44 L133 100 Q138 128 137 160 L134 254 Q100 260 66 254 ' +
  'L63 160 Q62 128 67 100 L69 44 Q62 24 66 14 Z';

/** The front edge of the panel on top, on the wearer's right, and the shadow beside it. */
const robeOverlap = (from: number): string =>
  shade(`M67 ${from} H78 Q77 180 74 255 L66 254 L63 160 Z`) +
  mark(`M78 ${from} Q77 180 74 254.5`, INK, 1.8);

/** A plum blossom: five round petals. */
const blossom = (x: number, y: number, r: number, petal: string, middle: string): string => {
  const petals = [0, 1, 2, 3, 4].map((i) => {
    const turn = ((i * 72 - 90) * Math.PI) / 180;
    return [
      +(x + Math.cos(turn) * r * 0.58).toFixed(1),
      +(y + Math.sin(turn) * r * 0.58).toFixed(1),
    ] as const;
  });
  return (
    dots(petals, petal, +(r * 0.46).toFixed(2)) + dots([[x, y]], middle, +(r * 0.3).toFixed(2))
  );
};

/** Kimono silks, each with the obi worn on it. */
const KIMONO_OBI: Readonly<Record<string, string>> = {
  [red]: GOLD,
  [pink]: teal,
  [purple]: BRIGHT_GOLD,
  [teal]: orange,
  [yellow]: red,
  [blue]: BRIGHT_GOLD,
  [magenta]: BRIGHT_GOLD,
  [lime]: magenta,
  [sky]: magenta,
  [orange]: green,
  [green]: BRIGHT_GOLD,
  [navy]: red,
};

const kimono = (c: string): string => {
  const obi = KIMONO_OBI[c] ?? GOLD;
  const petal = against(c, white, red);
  const middle = against(petal, GOLD, red);
  const second = against(c, '#ffc2d8', '#fff0a8', white);
  return (
    both(
      hangingSleeve(c, 196, 43) +
        blossom(54, 178, 8, petal, middle) +
        blossom(57, 153, 5, second, middle) +
        blossom(56, 60, 7, petal, middle) +
        blossom(48, 88, 5.5, second, middle),
    ) +
    shape(ROBE, c) +
    robeOverlap(100) +
    [
      [92, 240, 10, petal],
      [118, 232, 12, petal],
      [104, 214, 8, second],
      [126, 208, 7, petal],
      [90, 194, 6.5, petal],
      [115, 184, 6.5, second],
      [127, 158, 5.5, petal],
      [98, 164, 5, second],
    ]
      .map(([x, y, r, fill]) => blossom(+x, +y, +r, String(fill), middle))
      .join('') +
    wrap(c, [75, 72], white) +
    blossom(122, 40, 7, petal, middle) +
    // The tuck at the waist, below the obi.
    shape('M66.6 102 H133.4 L135 114 Q100 120 65 114 Z', c) +
    shape('M69 62 Q100 67 131 62 L131.5 70 Q100 75 68.5 70 Z', against(obi, '#ffc2d8', red)) +
    shape('M68.5 67 Q100 72 131.5 67 L134 105 Q100 110 66 105 Z', obi) +
    mark(
      'M68 78 L76 71 L84 79 L92 72 L100 80 L108 72 L116 79 L124 71 L132 78',
      against(obi, CREAM, red),
      2.4,
    ) +
    mark(
      'M67 101 L76 95 L84 103 L92 96 L100 104 L108 96 L116 103 L124 95 L133 101',
      against(obi, CREAM, red),
      2.4,
    ) +
    limb('M68.5 87 Q100 92 131.5 87', 3.5, against(obi, white, navy)) +
    `<circle cx="100" cy="89.5" r="4.2" fill="${red}" stroke="${INK}" stroke-width="1.6"/>`
  );
};

/** Cotton colours of a yukata, each with its plain obi. */
const YUKATA_OBI: Readonly<Record<string, string>> = {
  [white]: red,
  [INDIGO]: yellow,
  [pink]: purple,
  [sky]: orange,
  [yellow]: green,
  [lilac]: magenta,
  [red]: yellow,
  [teal]: yellow,
  [lime]: orange,
  [purple]: pink,
  [orange]: navy,
  [charcoal]: red,
};

/** A morning glory from the front: a round flower with a pale throat and five rays, on a leaf. */
const morningGlory = (x: number, y: number, r: number, cloth: string): string => {
  const flower = against(cloth, white, INDIGO);
  const leaf = against(cloth, '#4f9a5c', '#d8efb0');
  const points = Array.from({ length: 10 }, (_, i) => {
    const turn = ((i * 36 - 90) * Math.PI) / 180;
    const reach = r * (i % 2 ? 0.2 : 0.97);
    return `${(x + Math.cos(turn) * reach).toFixed(1)} ${(y + Math.sin(turn) * reach).toFixed(1)}`;
  });
  const [tipX, tipY] = [x - r * 1.35, y + r * 1.05];
  return (
    patch(
      `M${x} ${y} Q${x - r * 1.5} ${y - r * 0.1} ${tipX} ${tipY} Q${x} ${y + r * 1.5} ${x} ${y} Z`,
      leaf,
    ) +
    dots([[x, y]], flower, r) +
    patch(`M${points.join(' L')} Z`, cloth) +
    dots([[x, y]], cloth, r * 0.32)
  );
};

const yukata = (c: string): string => {
  const flower = (x: number, y: number, r = 10) => morningGlory(x, y, r, c);
  return (
    both(hangingSleeve(c, 146) + flower(57, 62, 8)) +
    shape(ROBE, c) +
    robeOverlap(96) +
    flower(99, 126) +
    flower(122, 152) +
    flower(96, 176) +
    flower(120, 198) +
    flower(94, 226) +
    flower(119, 239) +
    wrap(c, [71, 82]) +
    flower(120, 48, 8) +
    shape('M66.8 98 H133.2 L134.6 108 Q100 113 65.4 108 Z', c) +
    shape('M68 78 Q100 82 132 78 L133 99 Q100 104 67 99 Z', YUKATA_OBI[c] ?? red) +
    mark('M69 85 Q100 89.5 131 85', INK, 1.2)
  );
};

const mensKimono = (c: string): string => {
  const obi = against(c, SILVER_GREY, charcoal);
  return (
    both(hangingSleeve(c, 138)) +
    shape(ROBE, c) +
    robeOverlap(108) +
    wrap(c, [72, 106], white) +
    // Lower in front than at the sides.
    shape('M66.4 100 Q100 110 133.6 100 L134.6 111 Q100 121 65.2 111 Z', obi) +
    mark('M66 105.5 Q100 115.5 134 105.5', charcoal, 1.6)
  );
};

const STRIPED_TOP = '#f3d58e';

/** Wide pleated legs hanging from ties at height `waist`; the slits at the sides show the kimono. */
const hakama = (c: string, waist: number): string =>
  shape(
    `M71 ${waist} H129 L132 ${waist + 28} L138 ${waist + 34} L152 250 Q100 262 48 250 ` +
      `L62 ${waist + 34} L68 ${waist + 28} Z`,
    c,
  ) +
  shade(
    `M84 ${waist} L72 255 L48 250 L62 ${waist + 34} L68 ${waist + 28} L71 ${waist} Z ` +
      `M100 ${waist} L98 258 L84 257 L92 ${waist} Z M108 ${waist} L118 257 L132 254 L116 ${waist} Z`,
  ) +
  mark(
    `M78 ${waist} L60 252 M84 ${waist} L72 255 M92 ${waist} L84 257 M100 ${waist} L98 258 ` +
      `M108 ${waist} L118 257 M116 ${waist} L132 254`,
    INK,
    1.6,
  );

/** A woman's ties: high on the waist, in a bow with its ends hanging. */
const highTies = (c: string): string =>
  shape('M69 84 Q100 88 131 84 L132 98 Q100 102 68 98 Z', c) +
  mark('M68.5 91 Q100 95 131.5 91', INK, 1.4) +
  shape('M96 95 L86 128 L94 131 L101 98 Z M103 95 L112 126 L104 130 L99 98 Z', c) +
  shape('M100 92 Q86 80 80 87 Q79 98 84 101 Q92 101 100 95 Z', c) +
  shape('M100 92 Q114 80 120 87 Q121 98 116 101 Q108 101 100 95 Z', c) +
  shape('M95.5 88 H104.5 V99 H95.5 Z', c);

/** A man's ties: on the hips, lower in front, in a flat crossed knot, under a strip of the obi. */
const lowTies = (c: string): string =>
  shape(
    'M67.5 95 Q100 103 132.5 95 L133 104 Q100 112 67 104 Z',
    against(c, SILVER_GREY, charcoal),
  ) +
  shape('M67 100 Q100 110 133 100 L134 112 Q100 122 66 112 Z', c) +
  mark('M66.5 106 Q100 116 133.5 106', INK, 1.4) +
  shape('M86 108 H114 V116 H86 Z', c) +
  shape('M96 104 H104 V121 H96 Z', c);

/** Its top is never plain white: with red hakama that is what shrine maidens wear. */
const hakamaOutfit = (c: string, person: Person): string => {
  const stripe = '#c98b4a';
  const low = person === 'boy';
  return (
    both(
      hangingSleeve(STRIPED_TOP, 142) +
        mark('M61 26 L46 100 M69 24 L55 102 M66 110 L64 138 M73 100 L73 140', stripe, 2),
    ) +
    shape(
      'M84 4 L100 22 L116 4 L134 14 Q138 24 131 44 L135 150 H65 L69 44 Q62 24 66 14 Z',
      STRIPED_TOP,
    ) +
    mark('M74 24 V140 M126 24 V140', stripe, 2) +
    wrap(STRIPED_TOP, low ? [72, 100] : [72, 88], white) +
    mark(
      low ? 'M110 46 V98 M118 34 V96 M126 24 V95' : 'M110 46 V84 M118 34 V84 M126 24 V84',
      stripe,
      2,
    ) +
    (low ? hakama(c, 110) + lowTies(c) : hakama(c, 98) + highTies(c))
  );
};

/**
 * The collar of an open jacket: flat on the shoulders beside the neck and down both sides to
 * height `hem`. The strip that joins them behind the neck stays under the chin. Its inner edges
 * stay apart, so what is worn underneath shows; it is thick enough to cover a necklace's ends.
 */
const openCollar = (c: string, hem: number): string =>
  shape(
    `M94 -7 Q91 -0.5 85 1 Q76 1.5 74 8.5 Q74 24 75 60 V${hem} H85 V60 Q84 30 88 14 Q92 4 95 -4.3 H105 ` +
      `Q108 4 112 14 Q116 30 115 60 V${hem} H125 V60 Q126 24 126 8.5 Q124 1.5 115 1 Q109 -0.5 106 -7 Z`,
    c,
  );

/** Haori are open: two straight collars that never meet, held by a cord. */
const haori = (c: string): string => {
  const cord = against(c, white, red);
  return (
    both(
      shape(
        'M84 4 L66 9.5 Q47 13.5 43 32 L33 107 L61 114 L56 126 L47 149 Q64 158 84 154 L86 40 Z',
        c,
      ) +
        mark('M61 114 L66 82', INK, 1.4) +
        shape('M82 5 L66 13 Q61 24 66 44 L58 152 Q70 156 84 156 V8 Z', c) +
        mark('M68 60 L63 146', INK, 1.2),
    ) +
    openCollar(c, 157) +
    limb('M85 66 Q92 74 100 74 Q108 74 115 66', 2.6, cord) +
    limb('M99 76 L95 92 M101 76 L105 92', 2.6, cord) +
    `<circle cx="100" cy="75" r="4.4" fill="${cord}" stroke="${INK}" stroke-width="1.8"/>`
  );
};

const happiCoat = (c: string): string => {
  const print = against(c, white, blue);
  const band = against(c, '#33333d', white);
  return (
    both(
      shape('M84 4 L67 9.5 Q49 13.5 45 32 L34 78 L71 89 L84 40 Z', c) +
        patch('M37.4 69 L35.3 77.2 L70.4 87.6 L73 79.5 Z', print) +
        mark('M37 69 L73.4 79.6', INK, 1.4) +
        shape('M82 5 L66 13 Q61 24 66 44 L57 138 H84 V8 Z', c) +
        // A checked band right round the hem.
        shape('M59.5 107 H84 V138 H57 Z', print) +
        patch(
          'M60.7 108.2 H66 V115 H60.1 Z M72 108.2 H78 V115 H72 Z M66 115 H72 V122.5 H66 Z ' +
            'M59.5 122.5 H66 V130 H58.9 Z M72 122.5 H78 V130 H72 Z M66 130 H72 V136.8 H66 Z',
          c,
        ),
    ) + openCollar(band, 139)
  );
};

/** Summer cotton with woven stripes, the same for both halves of a jinbei. */
const jinbeiStripe = (c: string): string => against(c, SILVER_GREY, '#8fa3bd');

const jinbeiTop = (c: string): string => {
  const stripe = jinbeiStripe(c);
  return (
    both(
      shape('M84 4 L68 10 Q56 14 53 28 L40 68 L72 79 L84 34 Z', c) +
        mark('M61 26 L47 66 M68 24 L55 70 M74 30 L63 73', stripe, 1.8),
    ) +
    shape(
      'M84 4 L100 22 L116 4 L134 14 Q138 24 132 46 L137 132 Q100 137 63 132 L68 46 Q62 24 66 14 Z',
      c,
    ) +
    mark('M71 84 L69.5 130', stripe, 1.8) +
    wrap(c, [70, 90]) +
    mark(
      'M124 24 L128 131 M116 38 L118.5 132 M107 54 L109 133 M98 72 L99.5 133 M88.5 92 L90 133 M80 100 V132',
      stripe,
      1.8,
    ) +
    mark('M74 88 L72.5 132', INK, 1.8) +
    shape('M108 98 H127 L128 116 H109 Z', c) +
    // The outer pair of ties, on the wearer's right hip.
    limb('M74 90 L68 108 M75 90 L80 107', 2.4, c) +
    limb('M75 89 Q62 80 62 88 Q63 95 75 89 Q88 80 88 88 Q87 95 75 89', 2.4, c)
  );
};

const jinbeiShorts = (c: string): string =>
  shape('M69 97 H131 L142 190 Q122 194 103 191 L100 142 L97 191 Q78 194 58 190 Z', c) +
  mark(
    'M76 110 L67 190 M84 110 L78 191 M92 110 L89 191 M108 110 L111 191 M116 110 L122 191 M124 110 L133 190',
    jinbeiStripe(c),
    1.8,
  ) +
  mark('M100 109 V142', INK, 1.8) +
  both(mark('M59.5 181 Q78 185 96.6 182', INK, 1.4)) +
  shape('M69 97 H131 L132.4 109 H67.6 Z', c) +
  mark(
    'M75 100 V106 M83 100 V106 M91 100 V106 M109 100 V106 M117 100 V106 M125 100 V106',
    INK,
    1.4,
  );

/** The wood stays bare; the colour is the thong's. */
const geta = (c: string): string =>
  both(
    shape('M67 274 H74 V284 H67 Z M85 274 H92 V284 H85 Z', WOOD) +
      shape('M61 269.5 H99 V276 H61 Z', WOOD) +
      limb('M79 257 L71.5 267.5 L96 262', 4, c),
  );

/** One petal of folded silk, pointing up from the middle, with its fold. */
const foldedPetal = (c: string, length: number, width: number): string =>
  `<path d="M0 0 L${-width} ${-length * 0.62} Q${-width} ${-length} 0 ${-length} ` +
  `Q${width} ${-length} ${width} ${-length * 0.62} Z" fill="${c}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>` +
  mark(`M0 ${-length * 0.45} V${-length * 0.8}`, INK, 0.9);

/** A tsumami ornament: small squares of silk folded into two rings of petals, and a strand. */
const hairFlower = (c: string): string => {
  const inner = against(c, white, '#ffc2d8');
  const ring = (count: number, petal: string) =>
    Array.from(
      { length: count },
      (_, i) => `<g transform="rotate(${(i * 360) / count})">${petal}</g>`,
    ).join('');
  const strandPetal = (y: number) =>
    `<g transform="translate(9 ${y}) rotate(180)">${foldedPetal(c, 9, 3.6)}</g>`;
  return (
    `<g transform="translate(29 -62)">` +
    mark('M9 10 V38', GOLD, 1.6) +
    strandPetal(18) +
    strandPetal(26) +
    strandPetal(34) +
    ring(14, foldedPetal(c, 19, 4)) +
    ring(8, foldedPetal(inner, 11, 3.6)) +
    `<circle r="3.6" fill="${BRIGHT_GOLD}" stroke="${INK}" stroke-width="1.4"/>` +
    '</g>'
  );
};

const JINBEI_COLORS = [
  INDIGO,
  GREY,
  white,
  green,
  brown,
  red,
  purple,
  teal,
  sky,
  yellow,
  pink,
  charcoal,
];

export const JAPANESE: Wardrobe = {
  id: 'japanese',
  name: 'Japanese',
  group: 'east-asian',
  // A haori would hide most of the kimono.
  cardWithout: { girl: 'over' },
  pieces: [
    {
      id: 'japanese-kimono',
      name: 'Kimono',
      slot: 'full',
      who: 'girl',
      // Never white: that is for brides and for the dead.
      colors: Object.keys(KIMONO_OBI),
      view: '24 -6 152 272',
      draw: kimono,
    },
    {
      id: 'japanese-yukata',
      name: 'Yukata',
      slot: 'full',
      who: 'girl',
      colors: Object.keys(YUKATA_OBI),
      view: '24 -6 152 272',
      draw: yukata,
    },
    {
      id: 'japanese-hakama-outfit',
      name: 'Hakama outfit',
      slot: 'full',
      who: 'both',
      colors: [
        purple,
        navy,
        green,
        '#9c2340',
        brown,
        charcoal,
        teal,
        GREY,
        blue,
        magenta,
        orange,
        '#8a8f3c',
      ],
      view: '24 -6 152 272',
      draw: hakamaOutfit,
    },
    {
      id: 'japanese-mens-kimono',
      name: 'Men’s kimono',
      slot: 'full',
      who: 'boy',
      colors: [
        '#46597f',
        charcoal,
        '#7d5238',
        '#4a7358',
        '#84364a',
        '#6b4a86',
        GREY,
        '#4f86a8',
        '#8a8f3c',
        '#2b7f80',
        '#b8743a',
        '#c4ab7c',
      ],
      view: '24 -6 152 272',
      draw: mensKimono,
    },
    {
      id: 'japanese-haori',
      name: 'Haori',
      slot: 'over',
      who: 'both',
      colors: [
        teal,
        navy,
        '#9c2340',
        charcoal,
        white,
        yellow,
        orange,
        pink,
        lilac,
        purple,
        sky,
        green,
      ],
      view: '22 -12 156 175',
      draw: haori,
    },
    {
      id: 'japanese-happi-coat',
      name: 'Happi coat',
      slot: 'over',
      who: 'boy',
      colors: [blue, red, navy, white, yellow, orange, green, lime, teal, purple, pink, charcoal],
      view: '26 -12 148 156',
      draw: happiCoat,
    },
    {
      id: 'japanese-jinbei-top',
      name: 'Jinbei top',
      slot: 'top',
      who: 'both',
      colors: JINBEI_COLORS,
      view: '28 -6 144 148',
      draw: jinbeiTop,
    },
    {
      id: 'japanese-jinbei-shorts',
      name: 'Jinbei shorts',
      slot: 'bottom',
      who: 'both',
      colors: JINBEI_COLORS,
      view: '45 91 110 108',
      draw: jinbeiShorts,
    },
    {
      id: 'japanese-geta',
      name: 'Geta',
      slot: 'shoes',
      who: 'both',
      colors: [red, charcoal, white, navy, purple, pink, yellow, orange, green, lime, sky, brown],
      view: '54 248 92 46',
      draw: geta,
    },
    {
      id: 'japanese-hair-flower',
      name: 'Hair flower',
      slot: 'hair',
      who: 'girl',
      colors: [pink, red, white, yellow, orange, magenta, purple, lilac, blue, sky, teal, lime],
      view: '-4 -86 70 72',
      draw: hairFlower,
    },
  ],
};
