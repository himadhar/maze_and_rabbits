/** The HTML of Dress Up's screens and its Done card. Pure strings, no DOM. */

import { SKIN_TONES } from './art';
import { findPiece, WARDROBES, type WardrobeTabs } from './catalog';
import { DOLL_VIEWBOX, dollMarkup, lookSvg, thumbSvg } from './doll';
import { PERSONS, SKINS, SLOTS, surprise, takeOff } from './logic';
import type { Look, Outfit, Person, Piece, SkinTone, Wardrobe } from './types';

const PERSON_NAMES: Record<Person, string> = { girl: 'Girl', boy: 'Boy' };
const SKIN_NAMES: Record<SkinTone, string> = {
  light: 'Light skin',
  tan: 'Tan skin',
  brown: 'Brown skin',
  deep: 'Deep brown skin',
};

/** The doll's head, for the pictures people are chosen by. */
const FACE_VIEWBOX = '104 14 92 88';

export const APP_MARKUP = `
  <button class="profile-chip board-back-chip dress-exit" type="button" data-dress-exit aria-label="Back to all games">
    <span class="profile-chip-name">◀ GAMES</span>
  </button>
  <section class="dress-start" aria-label="Choose a person and clothes"></section>
  <section class="dress-room" aria-label="Dressing room">
    <div class="dress-stage" data-dress-stage>
      <svg class="dress-doll" data-dress-doll viewBox="${DOLL_VIEWBOX}" preserveAspectRatio="xMidYMax meet" role="img"></svg>
      <div class="dress-stage-persons" role="group" aria-label="Person"></div>
      <button class="dress-chip dress-home" type="button" data-dress-home aria-label="Change the person"></button>
      <div class="dress-stage-lookbook"></div>
    </div>
    <div class="dress-tray">
      <div class="dress-tabs" data-dress-groups role="group" aria-label="Clothes from"></div>
      <div class="dress-tabs" data-dress-regions role="group" aria-label="Region"></div>
      <div class="dress-rack">
        <div class="dress-tiles" role="group" aria-label="Clothes"></div>
        <div class="dress-colors" role="group" aria-label="Colours"></div>
      </div>
      <div class="dress-actions">
        <button class="dress-btn" type="button" data-dress-clear>Start over</button>
        <button class="dress-btn" type="button" data-dress-surprise>Surprise!</button>
        <button class="dress-btn dress-btn-done" type="button" data-dress-done>Done</button>
      </div>
    </div>
    <div class="dress-done-slot"></div>
  </section>
  <section class="dress-lookbook" aria-label="Lookbook">
    <header class="dress-lookbook-header">
      <button class="dress-chip" type="button" data-dress-lookbook-back>◀ Back</button>
      <h1 class="dress-title">Lookbook</h1>
    </header>
    <div class="dress-wall"></div>
  </section>
  <div class="dress-ask-slot"></div>
  <div class="dress-confetti" aria-hidden="true"></div>
`;

export const LOOKBOOK_FULL = 'Your lookbook is full. Take a look out to save a new one.';
export const NOT_SAVED = "This look couldn't be saved.";
export const NOT_REMOVED = "This look couldn't be removed.";

/** What became of the look when Done was pressed. */
export type DoneResult = 'saved' | 'duplicate' | 'full' | 'failed';

const DONE_MESSAGES: Record<DoneResult, string> = {
  saved: 'Saved in your lookbook!',
  duplicate: 'Saved in your lookbook!',
  full: LOOKBOOK_FULL,
  failed: NOT_SAVED,
};

export const BOOK_ICON = `<svg viewBox="0 0 32 32" aria-hidden="true" stroke="#3d2114" stroke-width="2.5" stroke-linejoin="round">
  <path d="M16 8 Q10 3 3 6 V26 Q10 23 16 27 Q22 23 29 26 V6 Q22 3 16 8 Z" fill="#fffdf5"/>
  <path d="M16 8 V27" fill="none"/>
  <path d="M22.5 17.5 L19.6 14.6 Q18.6 12 20.8 11.6 Q22 11.6 22.5 12.9 Q23 11.6 24.2 11.6 Q26.4 12 25.4 14.6 Z" fill="#e0685a" stroke="none"/>
</svg>`;

export const LOOKBOOK_BUTTON = `<button class="dress-chip dress-open-lookbook" type="button" data-dress-open-lookbook aria-label="Lookbook">${BOOK_ICON}<span>Lookbook</span></button>`;

export function startMarkup({ person, skin }: Look): string {
  const cards = WARDROBES.map(
    (wardrobe) => `
      <button class="dress-wardrobe" type="button" data-dress-wardrobe="${wardrobe.id}">
        ${lookSvg({ person, skin, outfit: cardOutfit(wardrobe, person) })}
        <span class="dress-wardrobe-name">${wardrobe.name}&nbsp;▶</span>
      </button>`,
  ).join('');
  return `
    <h1 class="dress-title">Dress Up</h1>
    <div class="dress-who">
      <h2 class="dress-step">Who will you dress?</h2>
      <div class="dress-people" role="group" aria-label="Person">${personButtons(person, skin)}</div>
      <div class="dress-skins" role="group" aria-label="Skin">
        ${SKINS.map((tone) =>
          dot('skin', tone, SKIN_TONES[tone], tone === skin, SKIN_NAMES[tone]),
        ).join('')}
      </div>
    </div>
    <div class="dress-what">
      <h2 class="dress-step">Tap some clothes to start!</h2>
      <div class="dress-wardrobes">${cards}</div>
    </div>
    ${LOOKBOOK_BUTTON}`;
}

function cardOutfit(wardrobe: Wardrobe, person: Person): Outfit {
  const outfit = surprise(wardrobe, person, firstOfEach);
  const without = wardrobe.cardWithout?.[person];
  return without ? takeOff(outfit, without) : outfit;
}

/** Portraits on the start screen; CSS shows only the names in the dressing room. */
export function personButtons(current: Person, skin: SkinTone): string {
  return PERSONS.map(
    (person) => `
      <button class="dress-chip dress-person" type="button" data-dress-person="${person}"
        aria-pressed="${person === current}">
        ${faceSvg({ person, skin, outfit: {} })}<span>${PERSON_NAMES[person]}</span>
      </button>`,
  ).join('');
}

export function homeMarkup(look: Look): string {
  return `${faceSvg(look)}<span>Change</span>`;
}

export function groupTabs({ groups }: WardrobeTabs): string {
  return groups.map(({ id, label, active }) => tab('group', id, label, active)).join('');
}

export function regionTabs({ regions }: WardrobeTabs): string {
  return regions.map(({ id, label, active }) => tab('region', id, label, active)).join('');
}

export function tileMarkup(
  piece: Piece,
  color: string,
  person: Person,
  worn: boolean,
  selected: boolean,
): string {
  return `
    <button class="dress-tile${selected ? ' is-selected' : ''}" type="button"
      data-dress-tile="${piece.id}" aria-pressed="${worn}">
      ${thumbSvg(piece, color, person)}
      <span class="dress-tile-name">${piece.tileName ?? piece.name}</span>
    </button>`;
}

export function colorsMarkup(piece: Piece, current: string): string {
  return `<span class="dress-colors-label">${piece.name} colour</span>
    <div class="dress-dots">${piece.colors
      .map((color, i) => dot('color', color, color, current === color, `Colour ${i + 1}`))
      .join('')}</div>`;
}

export function describeLook({ person, outfit }: Look): string {
  const names = SLOTS.flatMap((slot) => {
    const worn = outfit[slot];
    return (worn && findPiece(worn.id)?.name) ?? [];
  });
  return names.length > 0
    ? `${PERSON_NAMES[person]} wearing ${names.join(', ')}`
    : `${PERSON_NAMES[person]}, not dressed yet`;
}

/** Starting a new look would lose one that is not in the lookbook, so then it is not offered. */
export function doneCard(result: DoneResult): string {
  const kept = result === 'saved' || result === 'duplicate';
  return `
    <div class="dress-card" role="dialog" aria-modal="true" aria-labelledby="dress-card-title"
      aria-describedby="dress-card-text" data-dress-card="done">
      <h2 class="dress-title" id="dress-card-title">Ta-da!</h2>
      <p class="dress-card-text" id="dress-card-text">${DONE_MESSAGES[result]}</p>
      <div class="dress-card-actions">
        <button class="dress-btn dress-btn-main" type="button" data-dress-keep>Keep dressing</button>
        ${kept ? '<button class="dress-btn" type="button" data-dress-new>Start a new look</button>' : ''}
        <button class="dress-btn" type="button" data-dress-open-lookbook>Lookbook</button>
      </div>
    </div>`;
}

const CONFETTI_COLORS = ['#ffc83d', '#8fbc4a', '#e0685a', '#fffdf5', '#5fb3d4', '#f79cc0'];
const CONFETTI_COUNT = 36;

/** Spread over the whole width, with delays and swings that look random but never change. */
export function confettiMarkup(): string {
  return Array.from({ length: CONFETTI_COUNT }, (_, i) => {
    const scatter = (step: number) => ((i + 1) * step) % 1;
    const style = [
      `--x: ${(((i + 0.5) / CONFETTI_COUNT) * 100).toFixed(1)}%`,
      `--late: ${scatter(0.618).toFixed(2)}`,
      `--sway: ${(scatter(0.414) * 2 - 1).toFixed(2)}`,
      `--c: ${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}`,
    ].join('; ');
    return `<i style="${style}"></i>`;
  }).join('');
}

/** A steady "random" for `surprise`: the first piece of every slot. */
const firstOfEach = (): number => 0;

function faceSvg(look: Look): string {
  return `<svg viewBox="${FACE_VIEWBOX}" aria-hidden="true">${dollMarkup(look)}</svg>`;
}

function tab(kind: 'group' | 'region', id: string, label: string, active: boolean): string {
  return `<button class="dress-tab" type="button" data-dress-${kind}="${id}" aria-pressed="${active}">${label}</button>`;
}

function dot(
  kind: 'color' | 'skin',
  value: string,
  fill: string,
  active: boolean,
  label: string,
): string {
  return `<button class="dress-dot" type="button" data-dress-${kind}="${value}" aria-pressed="${active}" aria-label="${label}" style="--dress-dot: ${fill}"></button>`;
}
