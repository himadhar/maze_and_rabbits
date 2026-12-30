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
  OUTLINE,
  patch,
  shade,
  shape,
  sleeve,
} from '../art';
import type { Wardrobe } from '../types';

const { white, yellow, orange, red, pink, magenta, purple, lilac } = CLOTH;
const { navy, blue, sky, teal, green, lime, brown, charcoal } = CLOTH;

const MAROON = '#9c2340';
const DEEP_GREEN = '#1f7048';
const PLUM = '#6d3390';
/** Unbleached cotton, for the kasavu saree and the angavastram. */
const OFF_WHITE = '#fffaec';
/** Zari, the gold thread woven into borders and motifs. */
const ZARI = '#ffd76a';

const BLOUSE = 'M84 4 Q100 14 116 4 L134 14 Q138 24 131 44 L130 110 H70 L69 44 Q62 24 66 14 Z';

/** Festive silks and the colour of the border woven with each. */
const SILKS: Readonly<Record<string, string>> = {
  [magenta]: DEEP_GREEN,
  [red]: DEEP_GREEN,
  [orange]: MAROON,
  [yellow]: MAROON,
  [lime]: PLUM,
  [green]: MAROON,
  [teal]: MAROON,
  [sky]: navy,
  [blue]: magenta,
  [navy]: red,
  [purple]: DEEP_GREEN,
  [pink]: PLUM,
};
const contrast = (silk: string): string => SILKS[silk] ?? MAROON;

interface SareeCloth {
  blouse: string;
  cloth: string;
  border: string;
  /** Where the border starts at the hem; its lower edge is at y 257. */
  hemTop: number;
  /** Marks woven into the border along the chest, at the hem and across the pallu's end. */
  weave: string;
  motifs: string;
}

/**
 * The cloth goes round the waist, is pleated in front, crosses the chest from the wearer's right
 * hip and hangs down behind from the left shoulder. The arm belongs to the person underneath, so
 * the hanging end, the pallu, is cut out around it to look as if it were behind.
 */
const saree = ({ blouse, cloth, border, hemTop, weave, motifs }: SareeCloth): string =>
  both(sleeve(blouse, 50, 12)) +
  shape(
    'M128 60 L134 68 L142.4 114 Q144 124.4 152 124.4 Q160.4 124 161 114 L171 212 L138 218 L128 112 Z',
    cloth,
  ) +
  shape('M137 184 L169.3 178 L171 212 L138 218 Z', border) +
  shape('M69 97 H131 Q136 112 138 140 L142 257 Q100 266 58 257 L62 140 Q64 112 69 97 Z', cloth) +
  shape(`M58.4 ${hemTop} Q100 ${hemTop + 9} 141.6 ${hemTop} L142 257 Q100 266 58 257 Z`, border) +
  shade('M94 116 L82 260 L91 261 L98 116 Z M102 116 L101 262 L110 261 L106 116 Z') +
  mark(
    'M94 116 L82 260 M98 116 L91 261 M102 116 L101 262 M106 116 L110 261 M110 116 L119 260',
    INK,
  ) +
  shape(BLOUSE, blouse) +
  shape('M108 8 Q100 52 69 80 L67 119 Q104 124 133 114 L131 44 Q138 24 134 14 L116 4 Z', cloth) +
  motifs +
  mark('M128 14 Q122 74 74 112 M132 34 Q128 88 96 118', INK, 1.6) +
  shape('M108 8 Q100 52 69 80 L68 98 Q114 64 121 7 L116 4 Z', border) +
  weave;

/** Only the blouse changes: the saree itself is always off-white with gold. */
const kasavuSaree = (c: string): string =>
  saree({
    blouse: c,
    cloth: OFF_WHITE,
    border: GOLD,
    hemTop: 239,
    weave:
      mark('M112.5 9 Q105 56 70 87', ZARI, 2) +
      mark('M60.5 248 Q100 257 139.5 248 M141 197 L167 192', ZARI, 2),
    motifs: '',
  });

const silkSaree = (c: string): string =>
  saree({
    blouse: contrast(c),
    cloth: c,
    border: contrast(c),
    hemTop: 224,
    weave:
      mark('M112 10 Q104 55 70 85', ZARI, 2.4) +
      mark('M60 231 Q100 240 140 231 M60 250 Q100 259 140 250', ZARI, 2.4) +
      mark('M139 190 L168 185 M140 211 L169 205', ZARI, 2.4) +
      dots(
        [
          [146, 200],
          [154, 198.5],
          [162, 197],
          [66, 241.5],
          [76, 243.5],
          [126, 243.5],
          [134, 241.5],
        ],
        ZARI,
        2.6,
      ),
    motifs: dots(
      [
        [74, 138],
        [70, 164],
        [78, 184],
        [68, 206],
        [122, 138],
        [130, 160],
        [122, 184],
        [132, 206],
        [122, 40],
        [112, 72],
        [122, 94],
        [84, 116],
        [150, 144],
        [158, 164],
      ],
      against(c, ZARI, MAROON),
      2.8,
    ),
  });

const pattuPavadai = (c: string): string => {
  const blouse = contrast(c);
  return (
    shape('M69 86 H131 L157 250 Q100 264 43 250 Z', c) +
    shade('M81.5 98 L60 254 L43 250 L66 98 Z M96.5 98 L91 257 L75 256 L89 98 Z') +
    shade('M111 98 L125 256 L109 257 L103.5 98 Z') +
    mark(
      'M81.5 98 L60 254 M89 98 L75 256 M96.5 98 L91 257 M103.5 98 L109 257 M111 98 L125 256 M118.5 98 L140 254',
      INK,
      1.6,
    ) +
    dots(
      [
        [74, 146],
        [100, 142],
        [126, 146],
        [83, 170],
        [117, 170],
        [62, 178],
        [100, 192],
        [138, 178],
        [76, 206],
        [124, 206],
      ],
      against(c, ZARI, MAROON),
      3.2,
    ) +
    shape('M47 224 Q100 238 153 224 L157 250 Q100 264 43 250 Z', GOLD) +
    mark('M46.5 231 Q100 245 153.5 231 M44.5 244 Q100 258 155.5 244', blouse, 3) +
    both(
      shape('M84 4 L68 9 Q44 12 43 38 Q43 49 54 54 L74 58 L82 34 Z', blouse) +
        mark('M56 20 Q50 30 53 42 M66 18 Q62 32 64 46', INK, 1.6) +
        shape('M45 44 Q58 56 75 54 L74 63 Q56 64 43 52 Z', GOLD),
    ) +
    shape(
      'M84 4 Q100 14 116 4 L134 14 Q138 24 131 44 L133 98 Q100 104 67 98 L69 44 Q62 24 66 14 Z',
      blouse,
    ) +
    shape('M67.4 90 Q100 96 132.6 90 L133 98 Q100 104 67 98 Z', GOLD) +
    shape('M84 4 Q100 14 116 4 L122 7.3 Q100 27 78 7.3 Z', GOLD) +
    dots(
      [
        [84, 40],
        [116, 40],
        [84, 74],
        [116, 74],
        [100, 72],
      ],
      ZARI,
      2.6,
    )
  );
};

/** Gold set with a row of single stones and a small pendant, like an addigai. */
const necklace = (c: string): string => {
  const chain = 'M79 6 Q81 30 100 31 Q119 30 121 6';
  const stone = (x: number, y: number, r: number) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${INK}" stroke-width="1"/>`;
  return (
    limb(chain, 7, GOLD) +
    both(
      `<circle cx="94" cy="51" r="2.8" fill="${GOLD}" stroke="${INK}" stroke-width="1.4"/>` +
        stone(80, 11, 3) +
        stone(82.8, 18.4, 3) +
        stone(87.8, 25, 3) +
        stone(94.6, 29.6, 3),
    ) +
    `<circle cx="100" cy="53.5" r="2.8" fill="${GOLD}" stroke="${INK}" stroke-width="1.4"/>` +
    `<circle cx="100" cy="42" r="9" fill="${GOLD}" ${OUTLINE}/>` +
    stone(100, 42, 5.4)
  );
};

const jubba = (c: string): string =>
  both(sleeve(c, 104, 13)) +
  shape(
    'M84 4 Q100 14 116 4 L134 14 Q138 24 132 46 L141 172 Q100 179 59 172 L68 46 Q62 24 66 14 Z',
    c,
  ) +
  shade('M124 50 L132 46 L141 172 L126 175 Z') +
  mark('M65 150 L64 172 M135 150 L136 172', INK, 1.8) +
  mark('M60.5 164 Q100 171 139.5 164', INK, 1.4) +
  shape('M95 14 H105 V58 L100 65 L95 58 Z', c) +
  shape('M84 4 Q100 14 116 4 L122 7.3 Q100 25 78 7.3 Z', c) +
  dots(
    [
      [100, 27],
      [100, 39],
      [100, 51],
    ],
    against(c, GOLD, INK),
    2.6,
  );

/** Everyday cotton with woven stripes, worn loose over a mundu. */
const shirt = (c: string): string => {
  const stripe = against(c, CREAM, '#7fa3c7');
  return (
    both(sleeve(c, 56, 14) + mark('M61 28 L54 50 M69 32 L63 53', stripe, 2)) +
    shape(
      'M84 4 Q100 14 116 4 L134 14 Q138 24 132 44 L136 126 Q100 131 64 126 L68 44 Q62 24 66 14 Z',
      c,
    ) +
    mark('M75.5 30 L73 122 M85 38 L83.5 124 M115 38 L116.5 124 M124.5 30 L127 122', stripe, 2) +
    mark('M95 24 V128 M105 24 V128', INK, 1.6) +
    dots(
      [
        [100, 42],
        [100, 62],
        [100, 82],
        [100, 102],
      ],
      INK,
      2.2,
    ) +
    shape('M111 46 H127 V63 H111 Z', c) +
    mark('M111 51 H127', INK, 1.6) +
    both(shape('M84 2 L100 19 L88 35 L74 9 Z', c))
  );
};

/** One cloth wrapped round, its free edge falling open down the front. */
const mundu = (c: string): string =>
  shape('M68 97 H132 Q137 112 138 150 L142 256 Q100 265 58 256 L62 150 Q63 112 68 97 Z', white) +
  patch('M60 243 Q74 247 88 248 L88 260 Q72 259 59 255 Z', c) +
  shade('M69 108 H86 L90 150 L76 259 L59 255 L63 150 Z') +
  shape('M82 104 H132 Q137 112 138 150 L142 256 Q110 264 78 260 Q88 190 82 104 Z', white) +
  patch('M80 247.5 Q110 252 140.4 243.5 L140.8 254.8 Q110 262.5 79.4 258.8 Z', c) +
  patch('M83.3 109 H92 Q98 190 88.5 259.6 L79.4 258.8 Q89 190 83.3 109 Z', c) +
  mark('M92 109 Q98 190 88.8 249 Q112 252 140.2 243.5', INK, 1.4) +
  mark('M112 110 Q118 170 114 246 M126 110 Q132 170 130 242 M72 112 Q68 160 70 220', INK, 1.4) +
  shape('M67 96 Q100 101 133 96 L133 107 Q100 113 67 107 Z', white) +
  mark('M84 99 Q91 104 88 110', INK, 1.6);

const angavastram = (c: string): string =>
  mark('M111 129 V137 M117 129 V137 M123 128.5 V136.5 M129 128 V136 M135 127.5 V135.5', INK, 1.6) +
  shape(
    'M106 9 Q109 -2 121 0 Q134 3 138 14 Q140 24 138 44 L140 128 L107 131 L105 60 Z',
    OFF_WHITE,
  ) +
  patch('M107.4 9 Q109 2 114 .9 L112 60 L114 129.1 L108.2 129.7 L106.4 60 Z', c) +
  patch(
    'M130.5 5 Q135.5 9 136.8 14.6 Q138.6 24 136.8 44 L138.7 126.9 L132.5 127.4 L130.5 44 Z',
    c,
  ) +
  patch('M107 105 L138 102.5 L138.4 113 L108 115.5 Z', c) +
  mark('M114 1.6 L112 60 L114 129 M130.5 5 L130.5 44 L132.5 127', INK, 1.2) +
  mark('M118.5 7 L118 103 M124.5 8 L124.5 103', INK, 1.4);

/** A flat sole, straps that meet in a V between the toes, and a loop round the big toe. */
const sandals = (c: string): string =>
  both(
    shape('M60 271 H98 V276.5 H63 Q59 276 60 271 Z', c) +
      limb('M79 257 L72 267.5 L95.5 263', 4, c) +
      limb('M77 269.5 Q80 262.5 84 268.5', 2.5, c),
  );

/** A round bud on a short stalk. */
const bud = (x: number, y: number, turn: number, c: string): string =>
  `<path d="M0 0 C-1 -3 -5.6 -4 -5.2 -8.5 C-4.6 -13 4.6 -13 5.2 -8.5 C5.6 -4 1 -3 0 0 Z" transform="translate(${x} ${y}) rotate(${turn})" fill="${c}" stroke="${INK}" stroke-width="1.4"/>`;

/** Buds tied in pairs along a green string that falls with the hair. */
const jasmine = (c: string): string =>
  mark('M12 -76 Q34 -66 37 -42 Q41 -20 41 16', '#5f9a3c', 3) +
  [
    [14, -75, 110],
    [24, -68, 128],
    [31, -58, 146],
    [36, -46, 162],
    [38.5, -34, 170],
    [40, -22, 174],
    [40.5, -10, 178],
    [41, 2, 180],
    [41, 14, 180],
  ]
    .map(([x, y, along]) => bud(x, y, along - 66, c) + bud(x, y, along + 66, c))
    .join('');

export const SOUTH_INDIAN: Wardrobe = {
  id: 'south-indian',
  name: 'South Indian',
  group: 'indian',
  pieces: [
    {
      id: 'south-indian-silk-saree',
      name: 'Silk saree',
      slot: 'full',
      who: 'girl',
      colors: Object.keys(SILKS),
      view: '36 -6 144 278',
      draw: silkSaree,
    },
    {
      id: 'south-indian-kasavu-saree',
      name: 'Kasavu saree',
      slot: 'full',
      who: 'girl',
      colors: [
        '#a3283c',
        green,
        blue,
        magenta,
        orange,
        teal,
        purple,
        pink,
        sky,
        lime,
        navy,
        charcoal,
      ],
      view: '36 -6 144 278',
      draw: kasavuSaree,
    },
    {
      id: 'south-indian-pattu-pavadai',
      name: 'Pattu pavadai',
      slot: 'full',
      who: 'girl',
      colors: [green, orange, purple, yellow, blue, pink, red, teal, lime, magenta, sky, navy],
      view: '30 -6 140 274',
      draw: pattuPavadai,
    },
    {
      id: 'south-indian-jubba',
      name: 'Jubba',
      slot: 'top',
      who: 'boy',
      colors: [
        '#4f8fc4',
        '#f3dfae',
        '#b8433c',
        '#6f9f5a',
        yellow,
        white,
        orange,
        pink,
        lilac,
        purple,
        teal,
        brown,
      ],
      view: '28 -4 144 188',
      draw: jubba,
    },
    {
      id: 'south-indian-shirt',
      name: 'Shirt',
      slot: 'top',
      who: 'boy',
      colors: [
        '#d9824a',
        white,
        sky,
        yellow,
        lime,
        pink,
        red,
        blue,
        green,
        purple,
        brown,
        charcoal,
      ],
      view: '28 -4 144 136',
      draw: shirt,
    },
    {
      id: 'south-indian-mundu',
      name: 'Mundu',
      slot: 'bottom',
      who: 'boy',
      colors: [GOLD, red, green, blue, purple, orange, magenta, teal, navy, lime, pink, charcoal],
      draw: mundu,
    },
    {
      id: 'south-indian-sandals',
      name: 'Sandals',
      slot: 'shoes',
      who: 'both',
      colors: [
        '#b5713a',
        '#e3b778',
        '#6e4630',
        red,
        yellow,
        orange,
        pink,
        purple,
        blue,
        teal,
        lime,
        charcoal,
      ],
      draw: sandals,
    },
    {
      id: 'south-indian-angavastram',
      name: 'Angavastram',
      tileName: 'Anga\u00advastram',
      slot: 'over',
      who: 'boy',
      colors: [GOLD, red, green, blue, purple, orange, magenta, teal, navy, lime, pink, charcoal],
      view: '76 44 92 96',
      draw: angavastram,
    },
    {
      id: 'south-indian-necklace',
      name: 'Necklace',
      slot: 'neck',
      who: 'girl',
      colors: [red, green, blue, white, pink, magenta, purple, lime, orange, brown, sky, charcoal],
      view: '62 -4 76 72',
      draw: necklace,
    },
    {
      id: 'south-indian-jasmine',
      name: 'Jasmine',
      slot: 'hair',
      who: 'girl',
      colors: [white, '#ffeab0', '#ffd03a', '#ff913f'],
      view: '-26 -92 110 124',
      draw: jasmine,
    },
  ],
};
