import type { BoardGameApp } from '../board/games';
import type { KeyValueStore } from '../board/storage';
import { findPiece, WARDROBES, wardrobeTabs } from './catalog';
import { dollMarkup } from './doll';
import { PieceDrag, prefersLessMotion, type DragSource, type Point } from './drag';
import {
  isEmpty,
  PERSONS,
  piecesFor,
  recolour,
  SKINS,
  SLOTS,
  surprise,
  takeOff,
  wear,
} from './logic';
import { saveFirstCard, wallMarkup, type Removing } from './lookbook';
import {
  APP_MARKUP,
  colorsMarkup,
  confettiMarkup,
  describeLook,
  doneCard,
  groupTabs,
  homeMarkup,
  LOOKBOOK_BUTTON,
  personButtons,
  regionTabs,
  startMarkup,
  tileMarkup,
  type DoneResult,
} from './markup';
import {
  addLook,
  dress,
  isUnsaved,
  loadSave,
  LOOK_LIMIT,
  lookIn,
  openInDraft,
  removeLook,
  saveDraft,
  type Draft,
  type SavedLook,
} from './store';
import type { Look, Outfit, Person, Piece, SkinTone, Slot, Wardrobe } from './types';

export type DressView = 'start' | 'dressing' | 'lookbook';

/** Sound/haptic cues the host wires to its audio system. All soft: nothing here is ever wrong. */
export interface DressSounds {
  pick(): void;
  snap(): void;
  off(): void;
  surprise(): void;
  tada(): void;
}

export interface DressDeps {
  /** The active player's Dress Up save (re-read on every use, so profile switches just work). */
  storage: () => KeyValueStore;
  sounds: DressSounds;
  /** Randomness for Surprise!; defaults to Math.random. */
  rng?: () => number;
}

/** Every worn piece can be taken hold of within an area at least this wide and high. */
const MIN_GRAB_PX = 44;

/** A second tap on a tile this soon after its piece went on or off is part of a double tap. */
const DOUBLE_TAP_MS = 400;

const TWIRL_MS = 1100;

/**
 * A card's buttons ignore input this long after it opens, so a double tap on whatever opened it
 * cannot land on one of them.
 */
const CARD_GRACE_MS = 700;

/** Edge-on in the twirl: thin, but never through zero, where the clothes would turn mirrored. */
const EDGE_ON = 0.04;

/** Where the keyboard starts on each screen. */
const FIRST_FOCUS: Record<DressView, string> = {
  start: '.dress-start [data-dress-person][aria-pressed="true"]',
  dressing: '[data-dress-tile]',
  lookbook: '[data-dress-lookbook-back]',
};

/** Where the keyboard starts on a card: the first of these it has. Never on "Don't save". */
const CARD_FOCUS = '[data-dress-keep], [data-dress-save], [data-dress-back]';

/** Everything a card or the twirl puts out of reach. The way out to the board stays open. */
const BEHIND_CARDS = '.dress-start, .dress-stage, .dress-tray, .dress-lookbook';

/** Controls that take Enter and Space themselves, since the shared input manager swallows Space. */
const ACTS_ON_KEYDOWN = 'button';

type Card =
  | { kind: 'done'; result: DoneResult }
  /** Opening `next` would replace `outfit`, which may not be the one shown. */
  | { kind: 'save-first'; next: SavedLook; outfit: Look; blocked: 'full' | 'failed' | null };

/** Dress Up: the start screen, the dressing room and the lookbook, all in one overlay. */
export class DressUpApp implements BoardGameApp {
  readonly element: HTMLElement;
  private view: DressView = 'start';
  /** Every person's outfit in every wardrobe, and which of them is shown. */
  private draft: Draft = {
    person: 'girl',
    skin: 'brown',
    wardrobe: WARDROBES[0].id,
    outfits: { girl: {}, boy: {} },
  };
  /** The piece touched last, worn or not; the colour dots act on it. */
  private touched: Piece | null = null;
  /** Colours chosen since the game was opened, by piece id. */
  private readonly colors = new Map<string, string>();
  /** The piece that last landed or was tapped off, and when. */
  private changed: { piece: Piece; worn: boolean; at: number } | null = null;
  /**
   * The markup last put in each part of the screen, by selector. Anything drawing into those
   * parts must go through `fill`, or this goes stale and a later change is skipped.
   */
  private readonly filled = new Map<string, string>();
  /** The screen the lookbook was opened from. */
  private lookbookFrom: 'start' | 'dressing' = 'start';
  private removing: Removing | null = null;
  /** When a look was last removed and the ones after it moved up. */
  private removedAt = -Infinity;
  private card: Card | null = null;
  /** Pending end of an open card's grace period; 0 when its buttons take input. */
  private settleTimer = 0;
  private twirl: Animation | null = null;
  private exitHandler: (() => void) | null = null;
  private readonly drag: PieceDrag;
  private readonly rng: () => number;

  constructor(
    root: HTMLElement,
    private readonly deps: DressDeps,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'dress-app';
    this.element.id = 'dress-screen';
    this.element.innerHTML = APP_MARKUP;
    this.setHidden(true);
    root.append(this.element);

    this.rng = deps.rng ?? Math.random;
    this.element.addEventListener('click', this.onClick);
    this.element.addEventListener('keydown', this.onKey);
    this.element.addEventListener('keyup', this.onKeyUp);
    this.drag = new PieceDrag({
      root: this.element,
      stage: this.element.querySelector<HTMLElement>('[data-dress-stage]')!,
      doll: this.element.querySelector<SVGSVGElement>('[data-dress-doll]')!,
      person: () => this.look.person,
      source: (target, at) => this.dragSource(target, at),
      onDrop: (piece) => this.dropPiece(piece),
      onRemove: (slot) => this.removeSlot(slot),
      onTap: (piece, from) => (from ? this.selectPiece(piece) : this.tapTile(piece)),
    });
    this.publishHooks();
  }

  onExit(handler: () => void): void {
    this.exitHandler = handler;
  }

  /** The person shown, in what they wear from the wardrobe shown. */
  private get look(): Look {
    return lookIn(this.draft, this.draft.person, this.draft.wardrobe);
  }

  private get wardrobe(): Wardrobe {
    return WARDROBES.find(({ id }) => id === this.draft.wardrobe)!;
  }

  /** Picks up the player's outfit in progress, or begins at the start screen. */
  open(): void {
    const { person, skin, wardrobe, outfits } = loadSave(this.deps.storage());
    this.colors.clear();
    this.turnTo({ person, skin, wardrobe, outfits });
    // On the document, since a tap beside a card's buttons takes the focus out of the game.
    document.addEventListener('keydown', this.onEscape);
    this.setHidden(false);
    this.show(isEmpty(this.look.outfit) ? 'start' : 'dressing');
  }

  close(): void {
    document.removeEventListener('keydown', this.onEscape);
    this.drag.cancel();
    this.endCelebration();
    this.closeCard();
    this.removing = null;
    this.renderCard();
    this.setHidden(true);
  }

  private onClick = (event: MouseEvent): void => {
    // The game makes all its own sounds, so the shell must not add a click to them. `data-quiet`
    // would not do: by the time the shell looks, the button may have been replaced.
    event.stopPropagation();
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button) return;
    const { sounds } = this.deps;
    const data = button.dataset;
    if (this.isBusy() && !('dressExit' in data)) {
      if (!this.settleTimer && button.closest('[data-dress-card]')) this.onCardButton(data);
      return;
    }

    if ('dressExit' in data) {
      sounds.pick();
      this.exitHandler?.();
    } else if ('dressHome' in data) {
      sounds.pick();
      this.show('start');
    } else if (data.dressPerson) {
      this.choosePerson(PERSONS.find((person) => person === data.dressPerson));
    } else if (data.dressSkin) {
      this.chooseSkin(SKINS.find((skin) => skin === data.dressSkin));
    } else if (data.dressWardrobe) {
      sounds.pick();
      this.turnToWardrobe(data.dressWardrobe);
      this.show('dressing');
    } else if (data.dressGroup) {
      const { groups } = wardrobeTabs(WARDROBES, this.wardrobe.id);
      const group = groups.find(({ id }) => id === data.dressGroup);
      // The open group's own tab must not jump back to its first region.
      if (group && !group.active) {
        sounds.pick();
        this.turnToWardrobe(group.firstWardrobeId);
        this.render();
      }
    } else if (data.dressRegion) {
      if (this.turnToWardrobe(data.dressRegion)) sounds.pick();
      this.render();
    } else if (data.dressTile && event.detail === 0) {
      // Pointers reach the tiles through `drag`; this click came from assistive technology.
      const piece = findPiece(data.dressTile);
      if (piece) this.tapTile(piece);
    } else if (data.dressColor) {
      this.chooseColor(data.dressColor);
    } else if ('dressClear' in data) {
      sounds.off();
      this.setOutfit({});
      this.commit();
    } else if ('dressSurprise' in data) {
      sounds.surprise();
      this.setOutfit(surprise(this.wardrobe, this.look.person, this.rng));
      this.commit();
    } else if ('dressDone' in data) {
      this.finish();
    } else if ('dressOpenLookbook' in data) {
      this.openLookbook();
    } else if ('dressLookbookBack' in data) {
      sounds.pick();
      this.show(this.lookbookFrom);
      this.focusOn('[data-dress-open-lookbook]');
    } else if (data.dressLook) {
      // The second half of a double tap on Yes must not open the look that has moved there.
      if (performance.now() - this.removedAt >= DOUBLE_TAP_MS) this.pickLook(+data.dressLook);
    } else if (data.dressRemove) {
      this.askRemove(+data.dressRemove);
    } else if ('dressRemoveYes' in data) {
      this.removeAsked();
    } else if ('dressRemoveNo' in data) {
      this.keepAsked();
    }
  };

  private onCardButton(data: DOMStringMap): void {
    const { card } = this;
    if (card?.kind === 'save-first' && 'dressSave' in data) {
      this.saveFirst(card);
    } else if (card?.kind === 'save-first' && 'dressDontSave' in data) {
      this.openLook(card.next);
    } else if ('dressKeep' in data || 'dressBack' in data) {
      this.dismissCard();
    } else if ('dressNew' in data) {
      this.deps.sounds.pick();
      this.setOutfit({});
      this.keepDraft();
      this.show('start');
    } else if ('dressOpenLookbook' in data) {
      this.openLookbook();
    }
  }

  /**
   * Enter and Space wear a tile's piece or take it off, and click any other button. Cancelling the
   * key also stops the button's own click, so one press acts once. A key held down repeats, and by
   * then the focus may be on another button: one press of Done must not answer its card too.
   */
  private onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLElement>(ACTS_ON_KEYDOWN);
    if (!control) return;
    event.preventDefault();
    if (event.repeat) return;
    if (!control.dataset.dressTile) {
      // `onClick` knows what may be pressed during the twirl or while a card is open.
      control.click();
      return;
    }
    if (this.isBusy()) return;
    const piece = findPiece(control.dataset.dressTile);
    if (!piece) return;
    if (this.isWorn(piece)) this.removeSlot(piece.slot);
    else this.wearPiece(piece);
  };

  /**
   * Buttons click when Space comes up, in Firefox even if its going down was cancelled. They have
   * already acted by then.
   */
  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.key !== ' ' || !(event.target instanceof Element)) return;
    if (event.target.closest(ACTS_ON_KEYDOWN)) event.preventDefault();
  };

  /** Escape answers the question on show the way that changes nothing. */
  private onEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    if (this.card) this.dismissCard();
    else if (this.removing !== null) this.keepAsked();
  };

  /** The piece a pointer goes down on: a tile in the tray, or something the person wears. */
  private dragSource(target: Element, at: Point): DragSource | null {
    if (this.isBusy()) return null;
    const tile = target.closest<HTMLElement>('[data-dress-tile]');
    if (tile) {
      const piece = findPiece(tile.dataset.dressTile!);
      return piece ? { piece, color: this.colorOf(piece), from: null } : null;
    }
    // The small face on the Change button wears the clothes too; only the doll's come off.
    const from = target.closest('[data-dress-doll]') ? this.wornSlotAt(target, at) : undefined;
    const worn = from && this.look.outfit[from];
    const piece = worn && findPiece(worn.id);
    return piece ? { piece, color: worn.color, from } : null;
  }

  /**
   * The worn slot meant by a press on the doll. Thin pieces, like a tie, get a grab area bigger
   * than they look, which also wins over a much larger piece around them. Between pieces of
   * similar size, the one actually pressed wins.
   */
  private wornSlotAt(target: Element, { x, y }: Point): Slot | undefined {
    const doll = this.element.querySelector('[data-dress-doll]')!;
    const edge = doll.getBoundingClientRect();
    const worn = [...doll.querySelectorAll(':scope > [data-dress-worn]')].map((element) => {
      const box = element.getBoundingClientRect();
      return { element, box, area: box.width * box.height };
    });
    const pressed = worn.find(({ element }) => element.contains(target));
    const near = worn
      .filter(({ box, area }) => {
        const reachX = Math.max(box.width, MIN_GRAB_PX) / 2;
        const reachY = Math.max(box.height, MIN_GRAB_PX) / 2;
        // Shoes stand at the very bottom: what would stick out below the doll goes on top.
        const middleY = Math.min(box.top + box.height / 2, edge.bottom - reachY);
        return (
          Math.abs(x - (box.left + box.width / 2)) <= reachX &&
          Math.abs(y - middleY) <= reachY &&
          (!pressed || area < pressed.area / 2)
        );
      })
      .sort((a, b) => a.area - b.area);
    const slot = (near[0] ?? pressed)?.element.getAttribute('data-dress-worn');
    return SLOTS.find((candidate) => candidate === slot);
  }

  /** A piece lands on the person. One that was only lifted and put back changes nothing. */
  private dropPiece(piece: Piece): void {
    if (!this.isWorn(piece)) {
      this.changed = { piece, worn: true, at: performance.now() };
      this.wearPiece(piece);
      return;
    }
    this.touched = piece;
    this.render();
  }

  private wearPiece(piece: Piece): void {
    this.draft = dress(this.draft, wear(this.look.outfit, piece, this.colorOf(piece)));
    this.touched = piece;
    this.deps.sounds.snap();
    this.commit();
  }

  private removeSlot(slot: Slot): void {
    const worn = this.look.outfit[slot];
    if (!worn) return;
    this.touched = findPiece(worn.id) ?? null;
    this.draft = dress(this.draft, takeOff(this.look.outfit, slot));
    this.deps.sounds.off();
    this.commit();
  }

  /**
   * Flies a piece from its tile to the person, or takes off one that is on. The second half of a
   * double tap does not undo the first.
   */
  private tapTile(piece: Piece): void {
    const { changed } = this;
    const worn = this.isWorn(piece);
    if (
      changed?.piece === piece &&
      changed.worn === worn &&
      performance.now() - changed.at < DOUBLE_TAP_MS
    ) {
      return;
    }
    if (worn) {
      this.changed = { piece, worn: false, at: performance.now() };
      this.removeSlot(piece.slot);
      return;
    }
    const picture = this.element.querySelector(`[data-dress-tile="${piece.id}"] svg`);
    if (picture) this.drag.fly(piece, this.colorOf(piece), picture);
  }

  /** Points the colour dots at a piece the person wears. */
  private selectPiece(piece: Piece): void {
    this.touched = piece;
    this.deps.sounds.pick();
    this.render();
  }

  /** Shows the other person in their own clothes. */
  private choosePerson(person: Person | undefined): void {
    if (!person || person === this.draft.person) return;
    this.turnTo({ ...this.draft, person });
    this.deps.sounds.pick();
    this.commit();
  }

  private chooseSkin(skin: SkinTone | undefined): void {
    if (!skin || skin === this.draft.skin) return;
    this.draft = { ...this.draft, skin };
    this.deps.sounds.pick();
    this.commit();
  }

  private chooseColor(color: string): void {
    const piece = this.dotsPiece();
    if (!piece?.colors.includes(color)) return;
    this.colors.set(piece.id, color);
    this.touched = piece;
    this.draft = dress(this.draft, recolour(this.look.outfit, piece.id, color));
    this.deps.sounds.pick();
    this.commit();
  }

  /**
   * Turns to a wardrobe and what the person wears from it. The caller renders. Returns whether
   * that changed anything.
   */
  private turnToWardrobe(id: string): boolean {
    const known = WARDROBES.some((wardrobe) => wardrobe.id === id);
    if (!known || id === this.draft.wardrobe) return false;
    this.turnTo({ ...this.draft, wardrobe: id });
    this.keepDraft();
    return true;
  }

  /** Done: keeps the look at once, then celebrates. A piece in flight has landed by now. */
  private finish(): void {
    const dressed = !isEmpty(this.look.outfit);
    const card: Card | null = dressed ? { kind: 'done', result: this.addToLookbook() } : null;
    this.deps.sounds.tada();
    const reveal = () => {
      this.twirl = null;
      if (card) {
        this.openCard(card);
        return;
      }
      this.renderCard();
      this.focusOn('[data-dress-done]');
    };
    if (prefersLessMotion()) {
      reveal();
      return;
    }
    // Two turns that only ever show the front. A kimono wrapped the other way is for the dead, and
    // a pallu stays on its shoulder. The easings follow the width of something really turning.
    const pose = (width: number, lift: number) => `translateY(${lift}%) scaleX(${width})`;
    const closing = 'cubic-bezier(0.47, 0, 0.745, 0.715)';
    const opening = 'cubic-bezier(0.39, 0.575, 0.565, 1)';
    const doll = this.element.querySelector('[data-dress-doll]')!;
    const twirl = doll.animate(
      [
        { transform: pose(1, 0), easing: closing },
        { transform: pose(EDGE_ON, -1), easing: opening },
        { transform: pose(1, -2), easing: closing },
        { transform: pose(EDGE_ON, -1), easing: opening },
        { transform: pose(1, 0) },
      ],
      { duration: TWIRL_MS },
    );
    this.twirl = twirl;
    twirl.onfinish = () => {
      // It may have been stopped just as it ended.
      if (this.twirl === twirl) reveal();
    };
    if (dressed) this.fill('.dress-confetti', confettiMarkup());
    this.renderCard();
  }

  private addToLookbook(look = this.look): DoneResult {
    try {
      const result = addLook(this.deps.storage(), look);
      return result === 'empty' ? 'failed' : result;
    } catch {
      return 'failed';
    }
  }

  /** Stops the twirl, without its card, and sweeps up. */
  private endCelebration(): void {
    this.twirl?.cancel();
    this.twirl = null;
    this.fill('.dress-confetti', '');
  }

  /** Nothing but the card on show, if any, and the way out may be used. */
  private isBusy(): boolean {
    return this.twirl !== null || this.card !== null;
  }

  private openCard(card: Card): void {
    this.closeCard();
    this.card = card;
    this.element.classList.add('is-settling');
    this.settleTimer = window.setTimeout(() => this.settle(), CARD_GRACE_MS);
    this.renderCard();
    this.focusOn(CARD_FOCUS);
  }

  private settle(): void {
    window.clearTimeout(this.settleTimer);
    this.settleTimer = 0;
    this.element.classList.remove('is-settling');
  }

  /** The caller renders. */
  private closeCard(): void {
    this.settle();
    this.card = null;
  }

  /** Goes back to what was there before the card, and to the control that opened it. */
  private dismissCard(): void {
    const { card } = this;
    if (!card) return;
    this.deps.sounds.pick();
    this.endCelebration();
    this.closeCard();
    this.renderCard();
    this.focusOn(
      card.kind === 'done' ? '[data-dress-done]' : `[data-dress-look="${card.next.id}"]`,
    );
  }

  private openLookbook(): void {
    if (this.view !== 'lookbook') this.lookbookFrom = this.view;
    this.deps.sounds.pick();
    this.show('lookbook');
  }

  /** Opens a saved look, asking first if that would lose an outfit that is not saved. */
  private pickLook(id: number): void {
    const { looks } = loadSave(this.deps.storage());
    const next = looks.find((look) => look.id === id);
    if (!next) return;
    this.removing = null;
    const { draft } = this;
    const outfit = lookIn(draft, next.person, openInDraft(draft, next).wardrobe);
    if (!isUnsaved(outfit, looks)) {
      this.openLook(next);
      return;
    }
    this.deps.sounds.pick();
    this.render();
    const blocked = looks.length >= LOOK_LIMIT ? 'full' : null;
    this.openCard({ kind: 'save-first', next, outfit, blocked });
  }

  /** Saves the outfit in question and opens the other look, or says why it stays where it is. */
  private saveFirst(card: Card & { kind: 'save-first' }): void {
    const result = this.addToLookbook(card.outfit);
    if (result === 'full' || result === 'failed') {
      this.deps.sounds.pick();
      this.openCard({ ...card, blocked: result });
      return;
    }
    this.openLook(card.next);
  }

  /** Dresses the look's person in a copy of it. All other outfits stay as they are. */
  private openLook(look: SavedLook): void {
    this.turnTo(openInDraft(this.draft, look));
    this.deps.sounds.pick();
    this.keepDraft();
    this.show('dressing');
  }

  private askRemove(id: number): void {
    this.removing = { id, failed: false };
    this.deps.sounds.pick();
    this.render();
    this.focusOn('[data-dress-remove-no]');
  }

  private keepAsked(): void {
    const id = this.removing?.id;
    this.removing = null;
    this.deps.sounds.pick();
    this.render();
    this.focusOn(`[data-dress-remove="${id}"]`);
  }

  private removeAsked(): void {
    if (!this.removing) return;
    const { id } = this.removing;
    const storage = this.deps.storage();
    const at = loadSave(storage).looks.findIndex((look) => look.id === id);
    try {
      removeLook(storage, id);
    } catch {
      // Storage is blocked: the look stays, and so does the question.
      this.removing = { id, failed: true };
      this.deps.sounds.pick();
      this.render();
      return;
    }
    this.removedAt = performance.now();
    this.removing = null;
    this.deps.sounds.off();
    this.render();
    // On to the look that moved up, or the last one, or out of an empty lookbook.
    const { looks } = loadSave(storage);
    const next = looks[Math.min(at, looks.length - 1)];
    this.focusOn(next ? `[data-dress-remove="${next.id}"]` : FIRST_FOCUS.lookbook);
  }

  /** Shows another person, wardrobe or look. */
  private turnTo(draft: Draft): void {
    this.draft = draft;
    this.changed = null;
    this.setOutfit(this.look.outfit);
  }

  /** Replaces everything worn; the colour dots move to the first worn piece, if any. */
  private setOutfit(outfit: Outfit): void {
    this.draft = dress(this.draft, outfit);
    const worn = SLOTS.flatMap((slot) => outfit[slot] ?? []);
    for (const { id, color } of worn) this.colors.set(id, color);
    this.touched = worn.length > 0 ? (findPiece(worn[0].id) ?? null) : null;
  }

  private isWorn(piece: Piece): boolean {
    return this.look.outfit[piece.slot]?.id === piece.id;
  }

  private colorOf(piece: Piece): string {
    return this.colors.get(piece.id) ?? piece.colors[0];
  }

  /**
   * The piece the dots recolour: the last one touched while it can be seen, else the first tile.
   * Undefined for an empty tray.
   */
  private dotsPiece(): Piece | undefined {
    const tray = piecesFor(this.wardrobe, this.look.person);
    const { touched } = this;
    return touched && (this.isWorn(touched) || tray.includes(touched)) ? touched : tray[0];
  }

  /** Saves the outfits in progress and shows the current one. */
  private commit(): void {
    this.keepDraft();
    this.render();
  }

  private keepDraft(): void {
    try {
      saveDraft(this.deps.storage(), this.draft);
    } catch {
      // Storage is full or blocked: the outfit just isn't kept after this visit.
    }
  }

  /**
   * Changes screen, closing whatever lay over the last one, and moves the keyboard into it, away
   * from the control that is now hidden.
   */
  private show(view: DressView): void {
    this.endCelebration();
    this.closeCard();
    this.removing = null;
    this.view = view;
    this.render();
    this.focusOn(FIRST_FOCUS[view]);
  }

  /** Returns whether the control took the focus; a missing or hidden one does not. */
  private focusOn(selector: string): boolean {
    const control = this.element.querySelector<HTMLElement>(selector);
    control?.focus({ preventScroll: true });
    return control !== null && document.activeElement === control;
  }

  /** Replaces most of the screen's nodes, so never call it while a piece is being dragged. */
  private render(): void {
    const focused = this.focusedControl();
    const { view, look } = this;
    this.element.dataset.view = view;
    // Only the screen on show holds these buttons, so each control exists once.
    this.fill('.dress-start', view === 'start' ? startMarkup(look) : '');
    this.fill(
      '.dress-stage-persons',
      view === 'dressing' ? personButtons(look.person, look.skin) : '',
    );
    this.fill('.dress-stage-lookbook', view === 'dressing' ? LOOKBOOK_BUTTON : '');
    this.fill(
      '.dress-wall',
      view === 'lookbook' ? wallMarkup(loadSave(this.deps.storage()).looks, this.removing) : '',
    );
    if (view === 'dressing') this.renderRoom();
    this.renderCard();
    if (focused && !this.focusOn(focused)) this.focusOn(FIRST_FOCUS[view]);
  }

  private renderRoom(): void {
    const { look } = this;
    const doll = this.element.querySelector('[data-dress-doll]')!;
    doll.innerHTML = dollMarkup(look);
    doll.setAttribute('aria-label', describeLook(look));
    this.fill('[data-dress-home]', homeMarkup(look));

    const tabs = wardrobeTabs(WARDROBES, this.wardrobe.id);
    this.fill('[data-dress-groups]', groupTabs(tabs));
    this.fill('[data-dress-regions]', regionTabs(tabs));

    const selected = this.dotsPiece();
    this.fill(
      '.dress-tiles',
      piecesFor(this.wardrobe, look.person)
        .map((piece) =>
          tileMarkup(
            piece,
            this.colorOf(piece),
            look.person,
            this.isWorn(piece),
            piece === selected,
          ),
        )
        .join(''),
    );
    this.fill('.dress-colors', selected ? colorsMarkup(selected, this.colorOf(selected)) : '');
  }

  /** Shows the open card, if any, and puts everything behind it, or the twirl, out of reach. */
  private renderCard(): void {
    const { card } = this;
    this.fill('.dress-done-slot', card?.kind === 'done' ? doneCard(card.result) : '');
    this.fill(
      '.dress-ask-slot',
      card?.kind === 'save-first' ? saveFirstCard(card.outfit, card.blocked) : '',
    );
    const celebrating = this.twirl !== null || card?.kind === 'done';
    this.element.classList.toggle('is-celebrating', celebrating);
    for (const part of this.element.querySelectorAll<HTMLElement>(BEHIND_CARDS)) {
      part.inert = this.isBusy();
    }
  }

  /** A selector for the control with focus, to find it again after its markup is replaced. */
  private focusedControl(): string | null {
    const active = document.activeElement;
    if (!active || !this.element.contains(active)) return null;
    const attribute = [...active.attributes].find(({ name }) => name.startsWith('data-dress-'));
    return attribute ? `[${attribute.name}="${CSS.escape(attribute.value)}"]` : null;
  }

  /**
   * Leaves unchanged markup alone: a button replaced while it is held down, as when a piece
   * lands meanwhile, would never get its click.
   */
  private fill(selector: string, markup: string): void {
    if (this.filled.get(selector) === markup) return;
    this.filled.set(selector, markup);
    this.element.querySelector(selector)!.innerHTML = markup;
  }

  private setHidden(hidden: boolean): void {
    this.element.hidden = hidden;
    this.element.setAttribute('aria-hidden', String(hidden));
  }

  private publishHooks(): void {
    window.__dressUp = {
      getView: () => this.view,
      getLook: () => structuredClone(this.look),
      getWardrobe: () => this.wardrobe.id,
    };
  }
}

declare global {
  interface Window {
    __dressUp?: {
      getView(): DressView;
      getLook(): Look;
      /** Id of the wardrobe in the tray. */
      getWardrobe(): string;
    };
  }
}
