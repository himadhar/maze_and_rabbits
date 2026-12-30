/** The HTML of the lookbook's wall of pictures and of its save-first card. Pure strings, no DOM. */

import { lookSvg } from './doll';
import { BOOK_ICON, describeLook, LOOKBOOK_FULL, NOT_REMOVED, NOT_SAVED } from './markup';
import type { SavedLook } from './store';
import type { Look } from './types';

/** How many different backdrops, tilts and tapes the pictures have; see `data-style` in the CSS. */
const PHOTO_STYLES = 4;
/** Up to this many looks hang as big pictures in the middle of the wall. */
const FEW_LOOKS = 3;

/** The look that asks "Remove?", and whether a Yes has already failed. */
export interface Removing {
  id: number;
  failed: boolean;
}

export function wallMarkup(looks: readonly SavedLook[], removing: Removing | null): string {
  if (looks.length === 0) {
    return `<p class="dress-wall-empty">${BOOK_ICON}No looks yet. Dress someone up and press Done!</p>`;
  }
  const photos = looks.map((look) => photoMarkup(look, removing)).join('');
  return `<ul class="dress-photos${looks.length <= FEW_LOOKS ? ' is-few' : ''}">${photos}</ul>`;
}

/** `No` stands where the remove button was, so a double tap on that never removes anything. */
function photoMarkup(look: SavedLook, removing: Removing | null): string {
  const { id } = look;
  const name = describeLook(look);
  const content =
    removing?.id === id
      ? `<div class="dress-photo-picture">${lookSvg(look)}<p class="dress-photo-ask">${removing.failed ? `<span role="alert">${NOT_REMOVED}</span>` : ''}Remove?</p></div>
      <div class="dress-photo-strip" role="group" aria-label="Remove ${name}?">
        <button class="dress-btn" type="button" data-dress-remove-yes>Yes</button>
        <button class="dress-btn dress-btn-main" type="button" data-dress-remove-no>No</button>
      </div>`
      : `<button class="dress-photo-picture" type="button" data-dress-look="${id}" aria-label="${name}">${lookSvg(look)}</button>
      <div class="dress-photo-strip">
        <button class="dress-photo-remove" type="button" data-dress-remove="${id}" aria-label="Remove ${name}"><span>✕</span></button>
      </div>`;
  return `<li class="dress-photo" data-style="${id % PHOTO_STYLES}">${content}</li>`;
}

/**
 * Asks about `outfit`, which opening another look would replace. Why it can't be saved, if so,
 * stands in place of the Save button.
 */
export function saveFirstCard(outfit: Look, blocked: 'full' | 'failed' | null): string {
  const reason = blocked && (blocked === 'full' ? LOOKBOOK_FULL : NOT_SAVED);
  return `
    <div class="dress-card" role="dialog" aria-modal="true" aria-labelledby="dress-card-title" data-dress-card="save-first">
      <div class="dress-card-picture" role="img" aria-label="${describeLook(outfit)}">${lookSvg(outfit)}</div>
      <div class="dress-card-side">
        <h2 class="dress-title" id="dress-card-title">Save this one first?</h2>
        ${reason ? `<p class="dress-card-text">${reason}</p>` : ''}
        <div class="dress-card-actions">
          ${reason ? '' : '<button class="dress-btn dress-btn-main" type="button" data-dress-save>Save</button>'}
          <button class="dress-btn" type="button" data-dress-dont-save>Don't save</button>
          <button class="dress-btn" type="button" data-dress-back>Back</button>
        </div>
      </div>
    </div>`;
}
