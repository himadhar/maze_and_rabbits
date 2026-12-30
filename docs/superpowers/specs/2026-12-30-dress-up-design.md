# Dress Up — design

Working title. Items marked *(call)* were filled in by the designer, not asked for by the owner.

## Intent
The fifth game on the board: a paper-doll dress-up game. Pick a person and a wardrobe from somewhere in the world, then drag clothes onto the person and watch them snap into place.

The idea is the owner's 7-year-old daughter's, like the original Maze and Rabbits. It should stay true to her idea ("like tangram, but for clothes") and be fun for everyone.

## Goals
- Drag a garment onto the person; it snaps into place. Changing a top replaces the top, changing a bottom replaces the bottom.
- Three wardrobes at launch: **Western, South Indian, Japanese**.
- Adding a wardrobe later means adding drawings and one registration, with no change to game rules or screens.
- A 7-year-old can play unaided: choose by picture, names as small labels.
- Works with touch, mouse and keyboard, on phones (both orientations) up to desktop, with no page scrolling during play.

## Non-goals / anti-goals
- No score, goal, timer, ranking or leaderboard. The shared sun clock does not apply.
- Nothing is ever wrong: no "doesn't match" messages; any mix of pieces within a wardrobe is allowed. *(Mixing across wardrobes was dropped on 2026-12-30 at the owner's request: changing country resets the clothes.)*
- The person is never undressed: a plain vest and shorts are always underneath.
- No facts or reading passages about cultures.
- No Central Indian wardrobe (dropped by the owner).
- No sharing, exporting or uploading of looks.

## Approaches
1. **Draw each garment in code as SVG shapes (picked by the owner).** Instant recolouring, sharp at any size, no art pipeline, consistent with the other games. Costs: a clean cartoon look; rich textiles become borders and simple patterns.
2. Illustrated image files. Richer, but every image must match pose and style, and colours often need separate files.
3. Support both from day one. Flexible, but extra work now for something that may never be needed, and mixed styles look patchy.

## Reference mockup
`2026-12-30-dress-up-mockup.html` (beside this file; open it in a browser) is a throwaway sketch. The owner picked **Look B, "paper doll"** and raised no objection to the layout. It fixes the layout, proportions, palette and drawing style. Its code is not production code and its drawings are rough: redraw them with more care. Where it differs from this document, this document wins.

## Flow
1. **Start screen:** choose Girl or Boy, a skin tone (4 dots) *(call)*, and a wardrobe shown as a picture card. Also a button to the lookbook and one back to Games. Skin tone is independent of the wardrobe, and no wardrobe presets one. Every choice has a default, so one tap on a wardrobe starts play.
2. **Dressing screen:** as in the mockup. Person on the left and clothes on the right; on a portrait phone, person above and clothes below. The person and wardrobe can also be changed here. Each person keeps one outfit per wardrobe.
3. **Done:** the person twirls with a "Ta-da!". The twirl squeezes the person thin and back, twice, and never mirrors the clothes: mirrored, a kimono would wrap the wrong way (right side on top is for the dead) and a saree's pallu would hang from the wrong shoulder. The look is saved to the lookbook, and a small card offers **Keep dressing**, **Start a new look** (back to the start screen) and **Lookbook**. If the look could not be saved because the lookbook is full or storage failed, **Start a new look** is left out, so an unsaved look is never thrown away from this card.
4. **Lookbook:** saved looks as small pictures. Tapping one opens it on the dressing screen as a new copy. Each has a remove button with an inline "Remove?" confirmation.

**Unfinished outfits** *(call)*:
- Opening the game goes straight to the dressing screen if the saved in-progress outfit has anything on, otherwise to the start screen.
- **Each person has their own outfit in each wardrobe** *(changed 2026-12-30: the owner found clothes staying on after switching person, and after switching country)*. Changing person or wardrobe shows the outfit that belongs there, or vest and shorts if there is none yet, never a piece from elsewhere. Changing back brings the earlier outfit back. Skin tone is shared.
- "Start over" and "Start a new look" clear only the outfit shown.
- Opening a saved look goes to its person and wardrobe and replaces only the outfit there. A look saved before countries were separated may mix them; it opens whole, and when the game is next opened only the pieces of that wardrobe stay on the person. The copy in the lookbook never changes. If that outfit has unsaved changes, it asks "Save this one first?" with **Save**, **Don't save** and **Back**. If the lookbook is full, Save is not offered.

## Dressing rules
| Slot | Examples | Rule |
|---|---|---|
| top | shirt, sweater, jacket, jubba, jinbei top | replaces the top; takes off a full outfit |
| bottom | trousers, skirt, mundu, jinbei shorts | replaces the bottom; takes off a full outfit |
| full | dress, saree, kimono, hakama outfit | takes off both top and bottom |
| shoes | sneakers, sandals, geta | replaces shoes |
| neck | tie, necklace | replaces the neck piece |
| over | angavastram, haori, happi coat | worn over a top or full outfit; replaces the over piece *(call)* |
| hair | hat, jasmine, hair flower | replaces the hair piece |

- Full outfits covering top and bottom was agreed with the owner. Western jackets are tops, as the owner described; a haori is "over" because it is really worn over a kimono.
- Hakama are also worn over a kimono, so they are drawn as one full piece, "hakama outfit" (kimono top and hakama together), not as a separate bottom *(call; the mockup showed a separate bottom)*. This keeps the slot rules free of exceptions.
- When a full outfit comes off, the earlier top and bottom do not come back *(call)*.
- **Drag:** releasing anywhere over the person's area snaps the piece to its place with a small bounce. Releasing elsewhere sends it back. Dragging a worn piece off removes it. A cancelled drag changes nothing. One drag at a time.
- **Tap:** a tap or click on a tile also puts the piece on, flying it to its place. Tapping the tile of a worn piece takes it off again. Tapping a worn piece on the person selects it for the colour dots. *(Changed 2026-12-30: the owner clicked a dress and expected it to go on, and later could not find how to take a tie off.)*
- **Keyboard** *(call)*: tiles are focusable; Enter or Space puts a piece on or takes it off.
- **Colours:** 12 colours per piece, all visible at once *(raised from 3–4 on 2026-12-30 at the owner's request)*. A piece whose real colours are few, such as jasmine, may have fewer, but at least 4. The dots recolour the piece touched last. Colours suit the garment; the kasavu saree stays cream and gold, and only its blouse changes.
- **Surprise!** *(call, shown)*: a random outfit from the current wardrobe and person, always with a top and bottom or a full outfit.
- **Start over** *(call, shown)*: back to vest and shorts, no confirmation.

## Wardrobes
The dressing screen's tabs are the groups **Western**, **Indian** and **East & Southeast Asian**. A group with a single wardrobe shows that wardrobe's name on its tab, so launch looks like the mockup. A group with several gets a second row to choose from *(call)*.

Each piece is marked for girl, boy or both, and the tray shows the pieces for the chosen person *(call, following the owner's "pick gender first, then see the clothes")*. At most 9 pieces per person per wardrobe, so the tray never scrolls.

Launch pieces *(call; the builder may swap a piece that will not read clearly)*:

| Wardrobe | Both | Girl | Boy |
|---|---|---|---|
| Western | shirt, sweater, jacket, trousers, sneakers | skirt, dress, sun hat | shorts, tie, cap |
| South Indian | sandals | kasavu saree, silk saree, pattu pavadai (full), jasmine, necklace | jubba, short-sleeved shirt, mundu, angavastram |
| Japanese | jinbei top, jinbei shorts, hakama outfit, haori, geta | kimono, yukata, hair flower | men's kimono, happi coat |

Later, one at a time and out of scope now: West, North and East Indian; Chinese, Vietnamese, Indonesian.

**Getting garments right:**
- Regions differ by how clothes are worn and shaped, not just by colour.
- Kimono, yukata, jinbei and men's kimono close with the wearer's left side on top (to a viewer, the overlap looks like a "y").
- The saree pallu goes over the wearer's left shoulder.
- Everyday and festive wear only; no religious, ceremonial or uniform items.
- Check each garment against reference photos before drawing it. The owner reviews all the drawings before release.

## Saving
- Per profile, through `profiles.gameStorage('dress-up')`.
- A look stores person, skin tone, and each worn piece with its colour. Pictures are redrawn from that.
- Loading validates everything: unknown pieces or colours are dropped or reset, and broken data becomes an empty lookbook.
- Up to 48 looks *(call)*. When full, Done still celebrates, and the card says the lookbook is full and links to it. Nothing is deleted automatically.
- Done on a look identical to one already anywhere in the lookbook does not save a duplicate; the Ta-da and the card are the same as for a new look *(call; changed 2026-12-30: only the newest look used to count)*.
- The outfit in progress is saved too, so closing the game never loses it *(call)*.

## Board integration
- New folder `src/dressup/` following the Garden Snake pattern: `types.ts` (shared types), `logic.ts` (pure rules), `catalog.ts` (the wardrobes and their tabs), `store.ts` (the per-profile save), `art.ts` (SVG helpers and body geometry), `doll.ts` (the dressed person and the tile pictures), `markup.ts` (the HTML of the screens and the Done card), `lookbook.ts` (the HTML of the lookbook and the save-first card), `drag.ts` (dragging), `DressUpApp.ts` (implements `BoardGameApp`) and `boardEntry.ts` with `assets/card.svg`. Garment drawings are pure functions returning SVG strings, one file per wardrobe in `wardrobes/` (`western.ts`, `southIndian.ts`, `japanese.ts`), usable in Vitest's node environment. No Phaser.
- Registered in `src/board/catalog.ts` and `src/main.ts`, with its own card SVG. Id `dress-up`.
- **Unranked games:** today `AppFlow` treats a game as played only when `standing()` is non-null, and an unplayed card says "No scores yet. Be the first on the board!". The board needs a small game-agnostic way for a game to have no standing, to say whether it has been played, and to supply its own invitation text. Existing games keep their behaviour. The only leaderboard screen is Maze and Rabbits' own, so it needs no change.
- Card stat: "Looks saved". The game counts as played once a look has been saved.
- Sounds reuse soft existing effects only; never `danger`, `warning` or `game-over`.

## Quality bar
- Dragging stays smooth on phones; the page never scrolls or selects text during a drag.
- Touch targets are at least 44 px. Respect reduced motion (no twirl or bounce).
- Unit tests: slot rules, surprise, save validation, lookbook limit, and every piece drawing for each of its colours without error.
- E2E: open from card, drag on, swap, full outfit replaces two pieces, drag off, Done, reopen from lookbook, profile separation, and a small phone.

## Left to the builder
- Exact shapes, colours, animation timing, internal data types, and landscape-phone proportions.
- File split inside `src/dressup/`, as long as rules stay free of the DOM.
- The order of work, provided one wardrobe is complete end to end before the others are drawn.
