import {
  against,
  both,
  clearlyAgainst,
  CLOTH,
  CREAM,
  dots,
  INK,
  mark,
  shade,
  shape,
  sleeve,
  sleeveBand,
} from '../art';
import type { Wardrobe } from '../types';

const { white, yellow, orange, red, pink, magenta, purple, lilac } = CLOTH;
const { navy, blue, sky, teal, green, lime, brown, charcoal } = CLOTH;

const BUTTON = '#fffdf5';
const CORAL = '#d9608a';
const STRAW = '#a8742f';
const WINE = '#9c2340';

/** Knitted, printed and woven patterns: cream, or coral on pale cloth. */
const pattern = (c: string): string => against(c, CREAM, CORAL);
const button = (c: string): string => against(c, BUTTON, INK);

/** A top from the shoulders to a hem at y 118, a little wider than any waistband. */
const TOP =
  'M84 4 Q100 14 116 4 L134 14 Q138 24 132 44 L134 118 Q100 122 66 118 L68 44 Q62 24 66 14 Z';

const shirt = (c: string): string =>
  both(sleeve(c, 54, 13) + mark('M50 45 L70.5 51', INK, 1.6)) +
  shape(TOP, c) +
  shade('M124 46 L132 44 L134 118 L122 120 Z') +
  mark('M96 22 V119 M104 22 V119', INK, 1.6) +
  dots(
    [
      [100, 40],
      [100, 60],
      [100, 80],
      [100, 100],
    ],
    INK,
    2.2,
  ) +
  shape('M112 48 H126 V62 L119 67 L112 62 Z', c) +
  both(shape('M84 2 L100 19 L89 34 L75 9 Z', c));

const sweater = (c: string): string =>
  both(sleeve(c, 104, 12) + sleeveBand(c, 96, 106, 12)) +
  shape(TOP, c) +
  mark('M69 50 H131 M68 78 H132', pattern(c), 4) +
  mark(
    'M70 69 L77.5 59 L85 69 L92.5 59 L100 69 L107.5 59 L115 69 L122.5 59 L130 69',
    pattern(c),
    4,
  ) +
  shape('M67 106 Q100 110 133 106 L134 118 Q100 122 66 118 Z', c) +
  mark(
    'M75 109 V117 M83 110 V118 M91.5 110 V118 M100 110 V118 M108.5 110 V118 M117 110 V118 M125 109 V117',
    INK,
    1.5,
  ) +
  shape('M81 3 Q100 14 119 3 L122 9 Q100 27 78 9 Z', c) +
  mark('M88 9 L86 13 M96 11 L95.5 17 M104 11 L104.5 17 M112 9 L114 13', INK, 1.5);

const jacket = (c: string): string =>
  both(sleeve(c, 104, 13) + sleeveBand(c, 95, 106, 13)) +
  shape('M84 4 Q100 14 116 4 L122 8 V118 H78 V8 Z', CREAM) +
  mark('M80 52 H120 M80 66 H120 M80 80 H120 M80 94 H120 M80 108 H120', '#d98a7a', 4) +
  both(
    shape('M84 4 L66 14 Q62 24 68 44 L65 122 H89 L91 40 Z', c) +
      mark('M84 44 L82.5 110', INK, 1.6) +
      shape('M65.3 111 H89.3 L89 122 H65 Z', c) +
      shape('M69.5 54 H82 V66 L75.8 70 L69.5 66 Z', c) +
      shape('M84 1 L74 8 L73 24 L91 40 L91 18 Z', c),
  ) +
  dots(
    [
      [87, 54],
      [86.6, 74],
      [86.2, 94],
      [75.8, 60],
    ],
    button(c),
    2,
  ) +
  dots([[124.2, 60]], button(c), 2);

const trousers = (c: string): string =>
  shape('M69 97 H131 L134 152 L132 258 H104 L100 156 L96 258 H68 L66 152 Z', c) +
  shade('M121 112 L132.5 112 L134 152 L132 258 L122 258 Z') +
  shape('M69 97 H131 L131.6 108 H68.4 Z', c) +
  mark('M100 109 V156 M100 134 Q108 132 108 109', INK, 1.8) +
  both(mark('M81 109 Q80 122 67 125', INK, 1.8) + mark('M67.5 249 H96.5', INK, 1.8)) +
  dots([[100, 102.5]], button(c), 2.6);

const shorts = (c: string): string =>
  shape('M69 97 H131 L137 182 H104 L100 146 L96 182 H63 Z', c) +
  shade('M121 110 L131.8 110 L137 182 L122 182 Z') +
  shape('M69 97 H131 L131.6 108 H68.4 Z', c) +
  mark('M100 109 V146 M100 132 Q108 130 108 109', INK, 1.8) +
  both(mark('M81 109 Q80 122 67 125', INK, 1.8) + shape('M63.6 173 H95 L96 183 H63 Z', c)) +
  dots([[100, 102.5]], button(c), 2.6);

const skirt = (c: string): string =>
  shape(
    'M69 97 H131 L153 184 L139 192 L126 186 L113 194 L100 188 L87 194 L74 186 L61 192 L47 184 Z',
    c,
  ) +
  shade('M79 109 L61 192 L47 184 L68 109 Z M92.5 109 L87 194 L74 186 L85 109 Z') +
  shade('M107.5 109 L113 194 L100 188 L100 109 Z M121 109 L139 192 L126 186 L115 109 Z') +
  mark(
    'M79 109 L61 192 M85 109 L74 186 M92.5 109 L87 194 M100 109 V188 M107.5 109 L113 194 M115 109 L126 186 M121 109 L139 192',
    INK,
    1.6,
  ) +
  shape('M69 97 H131 L132 108 H68 Z', c) +
  dots([[78, 102.5]], button(c), 2.6);

const dress = (c: string): string =>
  both(
    shape('M84 4 L68 10 Q46 14 45 40 Q46 50 56 53 Q66 57 72 50 L82 34 Z', c) +
      mark('M52 45 L52 50 M60 46 L59 53 M67 45 L67 53', INK, 1.6),
  ) +
  shape(
    'M84 4 Q100 14 116 4 L134 14 Q138 24 131 44 L128 92 L158 206 Q129 219 100 217 Q71 219 42 206 L72 92 L69 44 Q62 24 66 14 Z',
    c,
  ) +
  mark('M46 196 Q72 208 100 206 Q128 208 154 196', pattern(c), 4) +
  dots(
    [
      [82, 60],
      [100, 54],
      [118, 60],
      [90, 76],
      [110, 76],
      [80, 122],
      [100, 128],
      [120, 122],
      [68, 148],
      [90, 152],
      [110, 152],
      [132, 148],
      [78, 174],
      [100, 180],
      [122, 174],
      [58, 178],
      [142, 178],
    ],
    pattern(c),
    3.2,
  ) +
  shape('M71 88 H129 L131 101 Q100 106 69 101 Z', pattern(c)) +
  both(shape('M84 2 Q86 10 100 14 Q102 30 86 29 Q72 26 74 8 Z', pattern(c)));

const sneakers = (c: string): string =>
  both(
    shape('M75 247 H96 V275 H64 Q59 263 70 260 Q75 257 75 247 Z', c) +
      shape('M61 268 Q62 260 70 260 Q74 264 73 270 H61 Z', white) +
      shape('M60 269 H97 V277 H61 Z', white) +
      mark('M77 252 L85 255 M76 257 L84 260 M74 262 L82 265', INK, 1.8),
  );

const tie = (c: string): string =>
  shape('M96 22 H104 L111 78 L100 92 L89 78 Z', c) +
  mark('M94.5 47 L104.5 38 M92.5 62 L107 50 M91 76 L108.5 63', pattern(c), 3) +
  shape('M92 9 Q100 13 108 9 L104.5 24 H95.5 Z', c);

const sunHat = (c: string): string =>
  shape('M-64 -50 Q-62 -64 -34 -62 H34 Q62 -64 64 -50 Q40 -40 0 -44 Q-40 -40 -64 -50 Z', c) +
  shape('M-36 -56 Q-36 -98 0 -98 Q36 -98 36 -56 Q0 -50 -36 -56 Z', c) +
  mark(
    'M-26 -76 Q0 -70 26 -76 M-20 -87 Q0 -82 20 -87 M-52 -52 Q0 -46 52 -52',
    against(c, STRAW, CREAM),
    1.6,
  ) +
  shape(
    'M-36.5 -66 Q0 -58 36.5 -66 L36 -55 Q0 -48 -36 -55 Z',
    clearlyAgainst(c, CORAL, CREAM, WINE),
  );

/** The peak points to one side: from straight ahead it would read as a woolly hat. */
const cap = (c: string): string =>
  shape('M-39 -48 Q-42 -94 0 -94 Q42 -94 39 -50 Q0 -58 -39 -48 Z', c) +
  mark('M-22 -53 Q-24 -80 0 -94 Q22 -82 23 -54', INK, 1.8) +
  shape(
    'M-18 -52 Q12 -68 40 -60 Q64 -55 73 -45 Q76 -39 69 -40 Q50 -46 26 -45 Q0 -44 -18 -52 Z',
    c,
  ) +
  mark('M-8 -52 Q18 -61 42 -54 Q56 -51 64 -46', INK, 1.4) +
  dots([[0, -95]], INK, 3.5);

export const WESTERN: Wardrobe = {
  id: 'western',
  name: 'Western',
  group: 'western',
  pieces: [
    {
      id: 'western-shirt',
      name: 'Shirt',
      slot: 'top',
      who: 'both',
      colors: [
        white,
        '#8ec5e8',
        '#f6b8c4',
        '#bfe3a0',
        yellow,
        orange,
        red,
        magenta,
        purple,
        blue,
        teal,
        charcoal,
      ],
      draw: shirt,
    },
    {
      id: 'western-sweater',
      name: 'Sweater',
      slot: 'top',
      who: 'both',
      colors: [
        '#e58a4a',
        '#5a9a8a',
        '#8d79c7',
        '#c94f3d',
        white,
        yellow,
        pink,
        magenta,
        sky,
        navy,
        lime,
        brown,
      ],
      draw: sweater,
    },
    {
      id: 'western-jacket',
      name: 'Jacket',
      slot: 'top',
      who: 'both',
      colors: [
        '#5f8fc4',
        '#c2604a',
        '#7a9a55',
        '#e0ab3c',
        white,
        pink,
        magenta,
        purple,
        navy,
        sky,
        teal,
        brown,
      ],
      draw: jacket,
    },
    {
      id: 'western-trousers',
      name: 'Trousers',
      slot: 'bottom',
      who: 'both',
      colors: [
        '#5577a8',
        '#9a7f62',
        '#777783',
        '#d8c094',
        white,
        yellow,
        orange,
        red,
        pink,
        purple,
        green,
        navy,
      ],
      draw: trousers,
    },
    {
      id: 'western-sneakers',
      name: 'Sneakers',
      slot: 'shoes',
      who: 'both',
      colors: [
        '#e8763a',
        '#5aa0d0',
        '#e07fa0',
        '#6fae5a',
        white,
        yellow,
        red,
        purple,
        lilac,
        navy,
        teal,
        brown,
      ],
      draw: sneakers,
    },
    {
      id: 'western-skirt',
      name: 'Skirt',
      slot: 'bottom',
      who: 'girl',
      colors: [
        '#d9608a',
        '#4f9a78',
        '#5f86c4',
        '#e8b03a',
        white,
        red,
        lime,
        sky,
        purple,
        lilac,
        navy,
        brown,
      ],
      view: '40 91 120 108',
      draw: skirt,
    },
    {
      id: 'western-dress',
      name: 'Dress',
      slot: 'full',
      who: 'girl',
      colors: [
        '#e06a5a',
        '#4fa3bf',
        '#9a80cc',
        '#6fae5a',
        white,
        yellow,
        orange,
        pink,
        magenta,
        purple,
        blue,
        navy,
      ],
      view: '36 -6 128 230',
      draw: dress,
    },
    {
      id: 'western-sun-hat',
      name: 'Sun hat',
      slot: 'hair',
      who: 'girl',
      colors: [
        '#f2d48a',
        '#fff6de',
        '#d9a066',
        red,
        pink,
        magenta,
        purple,
        navy,
        sky,
        teal,
        lime,
        brown,
      ],
      draw: sunHat,
    },
    {
      id: 'western-shorts',
      name: 'Shorts',
      slot: 'bottom',
      who: 'boy',
      colors: [
        '#c9b083',
        '#5a8fbf',
        '#7f9a5a',
        '#d9745a',
        white,
        yellow,
        lime,
        red,
        pink,
        purple,
        navy,
        teal,
      ],
      view: '45 91 110 98',
      draw: shorts,
    },
    {
      id: 'western-tie',
      name: 'Tie',
      slot: 'neck',
      who: 'boy',
      colors: [
        '#c94f3d',
        '#2f5f9f',
        '#3f7f3f',
        '#7a4f9f',
        white,
        yellow,
        orange,
        pink,
        magenta,
        sky,
        teal,
        charcoal,
      ],
      draw: tie,
    },
    {
      id: 'western-cap',
      name: 'Cap',
      slot: 'hair',
      who: 'boy',
      colors: [
        '#c94f3d',
        '#3f74b5',
        '#5a9a5a',
        '#f0b93a',
        white,
        orange,
        pink,
        magenta,
        purple,
        sky,
        teal,
        navy,
      ],
      view: '-60 -102 148 66',
      draw: cap,
    },
  ],
};
