import { expect, test, type Page } from '@playwright/test';
import { waitForScreen } from './helpers';

/** Each screen with its smallest allowed colour dot and how many dots stand in each row. */
const SIZES = [
  { width: 320, height: 568, dot: 36, dotRows: [6, 6] },
  { width: 568, height: 320, dot: 36, dotRows: [2, 2, 2, 2, 2, 2] },
  { width: 640, height: 360, dot: 44, dotRows: [2, 2, 2, 2, 2, 2] },
  { width: 390, height: 844, dot: 44, dotRows: [6, 6] },
  { width: 844, height: 390, dot: 44, dotRows: [2, 2, 2, 2, 2, 2] },
  { width: 1024, height: 768, dot: 44, dotRows: [6, 6] },
  { width: 1280, height: 800, dot: 44, dotRows: [12] },
  { width: 1280, height: 1024, dot: 44, dotRows: [12] },
];

const getView = (page: Page) => page.evaluate(() => window.__dressUp?.getView());
const getLook = (page: Page) => page.evaluate(() => window.__dressUp!.getLook());
const tile = (page: Page, id: string) => page.locator(`[data-dress-tile="${id}"]`);

/** Opens Dress Up from its card on the Games home that is already showing. */
async function openCard(page: Page) {
  await waitForScreen(page, 'games');
  await page.locator('[data-game-id="dress-up"]').click();
  await waitForScreen(page, 'game-app');
}

/** Loads the app and opens Dress Up from the board. */
async function openGame(page: Page) {
  await page.goto('/');
  await openCard(page);
}

/** Opens Dress Up and goes straight to the dressing screen with every default. */
async function startDressing(page: Page) {
  await openGame(page);
  await page.locator('[data-dress-wardrobe="western"]').click();
  expect(await getView(page)).toBe('dressing');
}

/** Each group's tab and the wardrobe it opens. */
const WARDROBE_OF = { western: 'western', indian: 'south-indian', 'east-asian': 'japanese' };
type Group = keyof typeof WARDROBE_OF;
const GROUPS = Object.keys(WARDROBE_OF) as Group[];

/** Turns the tray to a group's wardrobe. */
async function showGroup(page: Page, group: Group) {
  await page.locator(`[data-dress-group="${group}"]`).click();
  expect(await page.evaluate(() => window.__dressUp!.getWardrobe())).toBe(WARDROBE_OF[group]);
  const ids = await page
    .locator('[data-dress-tile]')
    .evaluateAll((tiles) => tiles.map((el) => (el as HTMLElement).dataset.dressTile!));
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) expect(id.startsWith(`${WARDROBE_OF[group]}-`), id).toBe(true);
  return ids;
}

/** Loads the app with exactly this Dress Up save and opens the game on it. */
async function openStored(page: Page, save: object) {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await page.evaluate((stored) => {
    const key = Object.keys(localStorage).find((name) => name.includes('dress-up-save'))!;
    localStorage.setItem(key, JSON.stringify(stored));
  }, save);
  await page.reload();
  await openCard(page);
}

/** Opens a look, saved before clothes were checked, of the boy wearing the girl's skirt. */
async function openStoredSkirt(page: Page) {
  const outfit = { bottom: { id: 'western-skirt', color: '#e0685a' } };
  await openStored(page, { looks: [{ id: 1, person: 'boy', skin: 'brown', outfit }], nextId: 2 });
  await openLookbook(page);
  await looksOnWall(page).click();
  expect(await getView(page)).toBe('dressing');
  expect((await getLook(page)).person).toBe('boy');
}

/** Longer than a second tap on a tile that has just been tapped is ignored. */
const DOUBLE_TAP_OVER_MS = 450;

/** Puts a piece on with the keyboard. */
async function wear(page: Page, id: string) {
  await tile(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(tile(page, id)).toHaveAttribute('aria-pressed', 'true');
}

type Point = { x: number; y: number };

async function center(page: Page, selector: string): Promise<Point> {
  const { x, y, width, height } = (await page.locator(selector).boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
}

/** A spot where this worn piece is the topmost thing, found by scanning its box. */
async function wornSpot(page: Page, slot: string): Promise<Point> {
  const spot = await page
    .locator(`[data-dress-doll] [data-dress-worn="${slot}"]`)
    .evaluate((worn) => {
      const { left, top, width, height } = worn.getBoundingClientRect();
      for (let row = 1; row < 12; row += 1) {
        for (let col = 1; col < 12; col += 1) {
          const [x, y] = [left + (width * col) / 12, top + (height * row) / 12];
          if (worn.contains(document.elementFromPoint(x, y))) return { x, y };
        }
      }
      return null;
    });
  expect(spot).not.toBeNull();
  return spot!;
}

async function drag(page: Page, from: Point, to: Point) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
}

async function dragTile(page: Page, id: string, to: Point) {
  await drag(page, await center(page, `[data-dress-tile="${id}"]`), to);
}

const ghost = (page: Page) => page.locator('.dress-ghost');
const stageCenter = (page: Page) => center(page, '[data-dress-stage]');
const trayCenter = (page: Page) => center(page, '.dress-tiles');

/** Counts writes of the Dress Up save from now on; every change to the look makes one. */
async function countSaves(page: Page) {
  await page.evaluate(() => {
    const { setItem } = Storage.prototype;
    document.body.dataset.saves = '0';
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.includes('dress-up')) {
        document.body.dataset.saves = String(Number(document.body.dataset.saves) + 1);
      }
      setItem.call(this, key, value);
    };
  });
}

/** Counts the clicks heard from now on: the only square waves, unlike the music's. */
async function countClickSounds(page: Page) {
  await page.evaluate(() => {
    const { start } = OscillatorNode.prototype;
    document.body.dataset.clicks = '0';
    OscillatorNode.prototype.start = function (when) {
      if (this.type === 'square') {
        document.body.dataset.clicks = String(Number(document.body.dataset.clicks) + 1);
      }
      start.call(this, when);
    };
  });
}

const clickSounds = (page: Page) => page.evaluate(() => Number(document.body.dataset.clicks));

const savesSoFar = (page: Page) => page.evaluate(() => Number(document.body.dataset.saves));

/** Notes what is on screen the moment the pointer goes up, before any animation can play. */
async function noteRelease(page: Page) {
  await page.evaluate(() =>
    addEventListener('pointerup', () => {
      const flying = document.querySelectorAll('.dress-ghost').length;
      const worn = Object.keys(window.__dressUp!.getLook().outfit).length;
      document.body.dataset.release = `${flying} flying, ${worn} worn`;
    }),
  );
}

const releaseNote = (page: Page) => page.evaluate(() => document.body.dataset.release);

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const el = document.scrollingElement!;
    return [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight];
  });
  expect(overflow).toEqual([0, 0]);
}

/**
 * Visible buttons that are too small (under 44 px, or `minDot` for colour dots), partly off the
 * screen or touching another one.
 */
async function badButtons(page: Page, minDot: number) {
  return page.locator('#dress-screen button:visible').evaluateAll((buttons, dotSize) => {
    const boxes = buttons.map((button) => button.getBoundingClientRect());
    return buttons.flatMap((button, i) => {
      const { width, height, left, top, right, bottom } = boxes[i];
      const fits = left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
      const clear = boxes.every(
        (box, j) =>
          i === j ||
          box.left >= right ||
          box.right <= left ||
          box.top >= bottom ||
          box.bottom <= top,
      );
      const min = button.matches('[data-dress-color]') ? dotSize : 44;
      if (width >= min && height >= min && fits && clear) return [];
      return [`${button.ariaLabel ?? button.textContent} ${width}x${height} at ${left},${top}`];
    });
  }, minDot);
}

/** How many colour dots stand in each row, top to bottom, and whether all are inside the tray. */
async function dotRows(page: Page) {
  return page.locator('[data-dress-color]').evaluateAll((dots) => {
    const tray = document.querySelector('.dress-tray')!.getBoundingClientRect();
    const rows = new Map<number, number>();
    let inside = true;
    for (const dot of dots) {
      const { left, right, top, bottom } = dot.getBoundingClientRect();
      rows.set(Math.round(top), (rows.get(Math.round(top)) ?? 0) + 1);
      inside &&= left >= tray.left && right <= tray.right;
      inside &&= top >= tray.top && bottom <= tray.bottom;
      // Nothing may lie over a dot or clip it.
      inside &&= document.elementFromPoint((left + right) / 2, (top + bottom) / 2) === dot;
    }
    return { rows: [...rows.values()], inside };
  });
}

test('Dress Up: a new card invites, opens on the start screen and exits to the board', async ({
  page,
}) => {
  await page.goto('/');
  await waitForScreen(page, 'games');
  const card = page.locator('[data-game-id="dress-up"]');
  await expect(card).toHaveClass(/is-new/);
  await expect(card.locator('.game-card-invite')).toHaveText(
    'Nobody is dressed up yet. Come and pick some clothes!',
  );

  await openCard(page);
  await expect(page.locator('#dress-screen')).toBeVisible();
  expect(await getView(page)).toBe('start');
  await page.locator('[data-dress-exit]').click();
  await waitForScreen(page, 'games');
  await expect(page.locator('#dress-screen')).toBeHidden();
});

test('Dress Up: picking a person, skin and wardrobe starts that look', async ({ page }) => {
  await openGame(page);
  await page.locator('[data-dress-person="boy"]').click();
  await page.locator('[data-dress-skin="deep"]').click();
  expect(await getView(page)).toBe('start');
  await page.locator('[data-dress-wardrobe="western"]').click();

  expect(await getView(page)).toBe('dressing');
  expect(await getLook(page)).toEqual({ person: 'boy', skin: 'deep', outfit: {} });
  expect(await page.evaluate(() => window.__dressUp!.getWardrobe())).toBe('western');
  await expect(tile(page, 'western-tie')).toBeVisible();
  await expect(tile(page, 'western-skirt')).toHaveCount(0);
});

test('Dress Up: one tap on a wardrobe starts with the defaults', async ({ page }) => {
  await startDressing(page);
  expect(await getLook(page)).toEqual({ person: 'girl', skin: 'brown', outfit: {} });
});

test('Dress Up: Enter and Space put a piece on and take it off, and keep focus', async ({
  page,
}) => {
  await startDressing(page);
  const shirt = tile(page, 'western-shirt');
  await expect(shirt).toHaveAttribute('aria-pressed', 'false');
  await shirt.focus();

  for (const [on, off] of [
    ['Enter', 'Space'],
    ['Space', 'Enter'],
  ]) {
    await page.keyboard.press(on);
    await expect(shirt).toHaveAttribute('aria-pressed', 'true');
    await expect(shirt).toBeFocused();
    await page.keyboard.press(off);
    await expect(shirt).toHaveAttribute('aria-pressed', 'false');
    await expect(shirt).toBeFocused();
  }
  expect((await getLook(page)).outfit).toEqual({});
});

test('Dress Up: Enter and Space on a colour dot act once each and keep focus', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await countSaves(page);
  await page.evaluate(() =>
    // On the document, so before the shared input manager on the window. Firefox clicks a button
    // when Space comes up unless the release is cancelled too.
    document.addEventListener('keyup', (event) => {
      document.body.dataset.keyup = String(event.defaultPrevented);
    }),
  );
  let saves = 0;
  for (const [key, color] of [
    ['Space', '#8ec5e8'],
    ['Enter', '#f6b8c4'],
  ]) {
    const dot = page.locator(`[data-dress-color="${color}"]`);
    await dot.focus();
    await page.keyboard.down(key);
    // Held down, it repeats.
    await page.keyboard.down(key);
    await page.keyboard.up(key);
    saves += 1;
    expect(await savesSoFar(page)).toBe(saves);
    expect((await getLook(page)).outfit.top?.color).toBe(color);
    await expect(dot).toBeFocused();
    if (key === 'Space') await expect(page.locator('body')).toHaveAttribute('data-keyup', 'true');
  }

  await page.locator('[data-dress-home]').click();
  await page.locator('[data-dress-skin="deep"]').focus();
  await page.keyboard.press('Space');
  expect((await getLook(page)).skin).toBe('deep');
  expect(await savesSoFar(page)).toBe(saves + 1);
});

test('Dress Up: Enter and Space press every other button too, once however long held', async ({
  page,
}) => {
  await startDressing(page);
  const surprise = page.locator('[data-dress-surprise]');
  await surprise.focus();
  await countSaves(page);
  let saves = 0;
  for (const key of ['Space', 'Enter']) {
    await page.keyboard.down(key);
    await page.keyboard.down(key);
    await page.keyboard.down(key);
    await page.keyboard.up(key);
    saves += 1;
    expect(await savesSoFar(page), key).toBe(saves);
    await expect(surprise).toBeFocused();
  }

  const press = async (selector: string) => {
    await page.locator(selector).focus();
    await page.keyboard.press('Space');
  };
  await press('[data-dress-clear]');
  expect((await getLook(page)).outfit).toEqual({});
  await press('[data-dress-group="east-asian"]');
  expect(await page.evaluate(() => window.__dressUp!.getWardrobe())).toBe('japanese');
  await press('[data-dress-person="boy"]');
  expect((await getLook(page)).person).toBe('boy');
  await press('[data-dress-open-lookbook]');
  expect(await getView(page)).toBe('lookbook');
  await press('[data-dress-lookbook-back]');
  expect(await getView(page)).toBe('dressing');
  await press('[data-dress-home]');
  expect(await getView(page)).toBe('start');
  await press('[data-dress-exit]');
  await waitForScreen(page, 'games');
});

test('Dress Up: Space held from one screen into the next presses nothing there', async ({
  page,
}) => {
  await openGame(page);
  await page.locator('[data-dress-wardrobe="western"]').focus();
  await page.keyboard.down('Space');
  expect(await getView(page)).toBe('dressing');
  await expect(tile(page, 'western-shirt')).toBeFocused();
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  expect((await getLook(page)).outfit).toEqual({});

  await page.locator('[data-dress-open-lookbook]').focus();
  await page.keyboard.down('Space');
  await expect(page.locator('[data-dress-lookbook-back]')).toBeFocused();
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  expect(await getView(page)).toBe('lookbook');
});

test('Dress Up: a click on a tile puts it on, once, and a later one takes it off', async ({
  page,
}) => {
  await startDressing(page);
  await countSaves(page);
  await tile(page, 'western-dress').click();
  await expect(tile(page, 'western-dress')).toHaveAttribute('aria-pressed', 'true');
  await expect(ghost(page)).toHaveCount(0);
  expect(await savesSoFar(page)).toBe(1);

  await tile(page, 'western-sneakers').click();
  await expect(tile(page, 'western-sneakers')).toHaveAttribute('aria-pressed', 'true');
  await expect(tile(page, 'western-sneakers')).toHaveClass(/is-selected/);

  await page.waitForTimeout(DOUBLE_TAP_OVER_MS);
  await tile(page, 'western-dress').click();
  await expect(tile(page, 'western-dress')).toHaveAttribute('aria-pressed', 'false');
  expect((await getLook(page)).outfit).toEqual({
    shoes: { id: 'western-sneakers', color: '#e8763a' },
  });
  // The dots stay on the piece taken off, so it can go back on in another colour.
  await expect(tile(page, 'western-dress')).toHaveClass(/is-selected/);
  await page.locator('[data-dress-color="#4fa3bf"]').click();
  await page.waitForTimeout(DOUBLE_TAP_OVER_MS);
  await tile(page, 'western-dress').click();
  await expect(tile(page, 'western-dress')).toHaveAttribute('aria-pressed', 'true');
  expect((await getLook(page)).outfit.full?.color).toBe('#4fa3bf');
});

test('Dress Up: a double click puts a piece on, or takes it off, once', async ({ page }) => {
  await startDressing(page);
  await countSaves(page);
  const selector = '[data-dress-tile="western-shirt"]';
  await page.dblclick(selector);
  await expect(tile(page, 'western-shirt')).toHaveAttribute('aria-pressed', 'true');
  await expect(ghost(page)).toHaveCount(0);
  expect(await savesSoFar(page)).toBe(1);

  await page.waitForTimeout(DOUBLE_TAP_OVER_MS);
  await page.dblclick(selector);
  // Nothing may be on its way back either.
  await expect(ghost(page)).toHaveCount(0);
  await expect(tile(page, 'western-shirt')).toHaveAttribute('aria-pressed', 'false');
  expect(await savesSoFar(page)).toBe(2);
});

test('Dress Up: taking a piece off does not hold up other tiles or the other person', async ({
  page,
}) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  // All at once, well inside the time a second tap on the shirt is ignored.
  await page.evaluate(() => {
    const click = (selector: string) => document.querySelector<HTMLElement>(selector)!.click();
    click('[data-dress-tile="western-shirt"]');
    click('[data-dress-tile="western-sneakers"]');
    click('[data-dress-person="boy"]');
    click('[data-dress-tile="western-shirt"]');
  });
  await expect(tile(page, 'western-shirt')).toHaveAttribute('aria-pressed', 'true');
  expect(Object.keys((await getLook(page)).outfit)).toEqual(['top']);
  await page.locator('[data-dress-person="girl"]').click();
  expect(Object.keys((await getLook(page)).outfit)).toEqual(['shoes']);
});

test('Dress Up: a second tap just after a piece has landed leaves it on', async ({ page }) => {
  await startDressing(page);
  await countSaves(page);
  await page.evaluate(() => {
    const shirt = () => document.querySelector<HTMLElement>('[data-dress-tile="western-shirt"]')!;
    return new Promise<void>((done) => {
      new MutationObserver((_changes, observer) => {
        if (shirt().getAttribute('aria-pressed') !== 'true') return;
        observer.disconnect();
        shirt().click();
        done();
      }).observe(document.querySelector('.dress-tiles')!, { childList: true });
      shirt().click();
    });
  });
  expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');
  expect(await savesSoFar(page)).toBe(1);
});

test('Dress Up: quick taps all land and leave nothing behind', async ({ page }) => {
  await startDressing(page);
  const at = (id: string) => center(page, `[data-dress-tile="${id}"]`);
  const [shirt, skirt, hat] = [
    await at('western-shirt'),
    await at('western-skirt'),
    await at('western-sun-hat'),
  ];
  await countSaves(page);
  for (const { x, y } of [shirt, shirt, skirt, hat, hat]) await page.mouse.click(x, y);
  await expect(tile(page, 'western-sun-hat')).toHaveAttribute('aria-pressed', 'true');
  await expect(ghost(page)).toHaveCount(0);
  expect(Object.keys((await getLook(page)).outfit).sort()).toEqual(['bottom', 'hair', 'top']);
  expect(await savesSoFar(page)).toBe(3);
});

test('Dress Up: a click made without a pointer also puts a piece on', async ({ page }) => {
  await startDressing(page);
  await tile(page, 'western-dress').evaluate((el: HTMLElement) => el.click());
  await expect(tile(page, 'western-dress')).toHaveAttribute('aria-pressed', 'true');
});

test('Dress Up: a dress replaces the top and bottom', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await wear(page, 'western-trousers');
  expect(Object.keys((await getLook(page)).outfit).sort()).toEqual(['bottom', 'top']);
  await wear(page, 'western-dress');
  expect(Object.keys((await getLook(page)).outfit)).toEqual(['full']);
  await expect(tile(page, 'western-shirt')).toHaveAttribute('aria-pressed', 'false');
});

test('Dress Up: a colour dot recolours the worn piece', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  const dot = page.locator('[data-dress-color="#8ec5e8"]');
  await dot.click();
  expect((await getLook(page)).outfit.top).toEqual({ id: 'western-shirt', color: '#8ec5e8' });
  await expect(dot).toHaveAttribute('aria-pressed', 'true');
});

test('Dress Up: each person keeps their own outfit', async ({ page }) => {
  await startDressing(page);
  const person = (id: string) => page.locator(`[data-dress-person="${id}"]`);
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-color="#8ec5e8"]').click();
  const girl = await getLook(page);

  await person('boy').click();
  expect(await getLook(page)).toEqual({ person: 'boy', skin: 'brown', outfit: {} });
  await expect(page.locator('[data-dress-doll] [data-dress-worn]')).toHaveCount(0);
  // Remembered colours are shared, so his shirt starts out blue. Recolouring it leaves hers alone.
  await wear(page, 'western-shirt');
  expect((await getLook(page)).outfit.top?.color).toBe('#8ec5e8');
  await page.locator('[data-dress-color="#f6b8c4"]').click();
  const boy = await getLook(page);

  await person('girl').click();
  expect(await getLook(page)).toEqual(girl);
  await expect(page.locator('[data-dress-color="#8ec5e8"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // The start screen swaps outfits too, and both survive a reload.
  await page.locator('[data-dress-home]').click();
  await person('boy').click();
  expect(await getLook(page)).toEqual(boy);
  await page.reload();
  await openCard(page);
  expect(await getView(page)).toBe('dressing');
  expect(await getLook(page)).toEqual(boy);
  await person('girl').click();
  expect(await getLook(page)).toEqual(girl);
});

test('Dress Up: choosing the person already shown changes and saves nothing', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  const look = await getLook(page);
  await countSaves(page);
  await page.locator('[data-dress-person="girl"]').click();
  expect(await getLook(page)).toEqual(look);
  expect(await savesSoFar(page)).toBe(0);
});

test('Dress Up: choosing the skin already shown makes no sound and saves nothing', async ({
  page,
}) => {
  await openGame(page);
  await countSaves(page);
  await countClickSounds(page);
  await page.locator('[data-dress-skin="brown"]').click();
  expect([await clickSounds(page), await savesSoFar(page)]).toEqual([0, 0]);
  await page.locator('[data-dress-skin="deep"]').click();
  expect([await clickSounds(page), await savesSoFar(page)]).toEqual([1, 1]);
});

test('Dress Up: choosing what is already shown makes no sound', async ({ page }) => {
  await startDressing(page);
  await countClickSounds(page);
  await page.locator('[data-dress-person="girl"]').click();
  await showGroup(page, 'western');
  // No group has two wardrobes yet, so the region button is made here.
  await page.locator('[data-dress-regions]').evaluate((row) => {
    const button = document.createElement('button');
    button.dataset.dressRegion = 'western';
    row.append(button);
    button.click();
    button.remove();
  });
  expect(await clickSounds(page)).toBe(0);
  await showGroup(page, 'indian');
  expect(await clickSounds(page)).toBe(1);
  await page.locator('[data-dress-person="boy"]').click();
  expect(await clickSounds(page)).toBe(2);
  // On the start screen a card does something even for the wardrobe shown last: it starts play.
  await page.locator('[data-dress-home]').click();
  await page.locator('[data-dress-person="boy"]').click();
  expect(await clickSounds(page)).toBe(3);
  await page.locator('[data-dress-wardrobe="south-indian"]').click();
  expect(await clickSounds(page)).toBe(4);
});

test('Dress Up: a wardrobe with nothing for the person shows an empty tray', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/src/dressup/wardrobes/japanese.ts*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `${await response.text()}\nJAPANESE.pieces.length = 0;`,
    });
  });
  await startDressing(page);
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-group="east-asian"]').click();
  await expect(page.locator('[data-dress-group="east-asian"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('[data-dress-tile], [data-dress-color]')).toHaveCount(0);
  await page.locator('[data-dress-surprise]').click();
  await page.locator('[data-dress-person="boy"]').click();
  expect(await getLook(page)).toEqual({ person: 'boy', skin: 'brown', outfit: {} });
  await page.locator('[data-dress-person="girl"]').click();
  await showGroup(page, 'western');
  expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');
  expect(errors).toEqual([]);
});

test('Dress Up: Start over and Surprise leave the other person alone', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-dress');
  const girl = await getLook(page);
  await page.locator('[data-dress-person="boy"]').click();
  await page.locator('[data-dress-surprise]').click();
  await page.locator('[data-dress-clear]').click();
  expect((await getLook(page)).outfit).toEqual({});
  await page.locator('[data-dress-person="girl"]').click();
  expect(await getLook(page)).toEqual(girl);
});

test('Dress Up: a piece in flight lands on the person it was meant for', async ({ page }) => {
  await startDressing(page);
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-dress-tile="western-shirt"]')!.click();
    document.querySelector<HTMLElement>('[data-dress-person="boy"]')!.click();
  });
  expect(await getLook(page)).toEqual({ person: 'boy', skin: 'brown', outfit: {} });
  await expect(ghost(page)).toHaveCount(0);
  await page.locator('[data-dress-person="girl"]').click();
  expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');
});

test('Dress Up: a person button works when a piece lands while it is held down', async ({
  page,
}) => {
  await startDressing(page);
  const boy = await center(page, '[data-dress-person="boy"]');
  await page.mouse.move(boy.x, boy.y);
  await tile(page, 'western-shirt').evaluate((el: HTMLElement) => {
    el.click();
    document.querySelector('.dress-ghost')!.getAnimations()[0].pause();
  });
  await page.mouse.down();
  await ghost(page).evaluate((el) => el.getAnimations()[0].finish());
  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.up();
  expect(await getLook(page)).toEqual({ person: 'boy', skin: 'brown', outfit: {} });
  await page.locator('[data-dress-person="girl"]').click();
  expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');
});

test('Dress Up: changing country takes the clothes off, and changing back returns them', async ({
  page,
}) => {
  await startDressing(page);
  await showGroup(page, 'indian');
  await wear(page, 'south-indian-necklace');
  const color = await page
    .locator('[data-dress-color][aria-pressed="false"]')
    .last()
    .getAttribute('data-dress-color');
  await page.locator(`[data-dress-color="${color}"]`).click();
  const dressed = await getLook(page);
  expect(dressed.outfit.neck).toEqual({ id: 'south-indian-necklace', color });
  const worn = page.locator('[data-dress-doll] [data-dress-worn]');

  await showGroup(page, 'east-asian');
  expect(await getLook(page)).toEqual({ ...dressed, outfit: {} });
  await expect(worn).toHaveCount(0);
  await expect(page.locator('[data-dress-home] [data-dress-worn]')).toHaveCount(0);
  await expect(page.locator('[data-dress-tile][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('[data-dress-tile]').first()).toHaveClass(/is-selected/);
  await expect(page.locator('.dress-colors-label')).toHaveText('Kimono colour');

  await showGroup(page, 'indian');
  expect(await getLook(page)).toEqual(dressed);
  await expect(worn).toHaveCount(1);
  await expect(tile(page, 'south-indian-necklace')).toHaveAttribute('aria-pressed', 'true');
  await expect(tile(page, 'south-indian-necklace')).toHaveClass(/is-selected/);
  await expect(page.locator('.dress-colors-label')).toHaveText('Necklace colour');
  await expect(page.locator(`[data-dress-color="${color}"]`)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('Dress Up: the wardrobe cards and the region row change the outfit too', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  const shirt = await getLook(page);
  await page.locator('[data-dress-home]').click();
  // The pictures on the cards are only examples, whatever is worn.
  await page.locator('[data-dress-wardrobe="japanese"]').click();
  expect((await getLook(page)).outfit).toEqual({});
  await wear(page, 'japanese-haori');
  const haori = await getLook(page);
  await page.locator('[data-dress-home]').click();
  await page.locator('[data-dress-wardrobe="western"]').click();
  expect(await getLook(page)).toEqual(shirt);

  // No group has two wardrobes yet, so the region button is made here.
  const pickRegion = (id: string) =>
    page.locator('[data-dress-regions]').evaluate((row, region) => {
      const button = document.createElement('button');
      button.dataset.dressRegion = region;
      row.append(button);
      button.click();
      button.remove();
    }, id);
  await pickRegion('japanese');
  expect(await getLook(page)).toEqual(haori);
  await expect(tile(page, 'japanese-haori')).toHaveAttribute('aria-pressed', 'true');
  await pickRegion('western');
  expect(await getLook(page)).toEqual(shirt);
});

test('Dress Up: choosing the wardrobe already shown changes and saves nothing', async ({
  page,
}) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await wear(page, 'western-skirt');
  const look = await getLook(page);
  await countSaves(page);
  await showGroup(page, 'western');
  await page.locator('[data-dress-home]').click();
  await page.locator('[data-dress-wardrobe="western"]').click();
  expect(await getLook(page)).toEqual(look);
  await expect(tile(page, 'western-skirt')).toHaveClass(/is-selected/);
  expect(await savesSoFar(page)).toBe(0);
});

test('Dress Up: each person has an outfit per wardrobe, all kept by a reload', async ({ page }) => {
  await startDressing(page);
  const wardrobe = () => page.evaluate(() => window.__dressUp!.getWardrobe());
  const outfits = [
    ['girl', 'western', 'western-skirt'],
    ['girl', 'indian', 'south-indian-necklace'],
    ['girl', 'east-asian', 'japanese-kimono'],
    ['boy', 'western', 'western-tie'],
    ['boy', 'indian', 'south-indian-mundu'],
    ['boy', 'east-asian', 'japanese-haori'],
  ] as const;
  const expectAll = async (cleared = '') => {
    for (const [who, group, id] of outfits) {
      await person(page, who).click();
      await showGroup(page, group);
      const worn = Object.values((await getLook(page)).outfit).map((piece) => piece.id);
      expect(worn).toEqual(id === cleared ? [] : [id]);
    }
  };
  for (const [who, group, id] of outfits) {
    await person(page, who).click();
    await showGroup(page, group);
    expect((await getLook(page)).outfit).toEqual({});
    await wear(page, id);
  }
  await expectAll();
  await page.reload();
  await openCard(page);
  expect(await getView(page)).toBe('dressing');
  expect(await wardrobe()).toBe('japanese');
  expect((await getLook(page)).person).toBe('boy');
  await expectAll();

  // Start over, after a Surprise, empties the one shown and no other.
  await person(page, 'girl').click();
  await showGroup(page, 'indian');
  await page.locator('[data-dress-surprise]').click();
  await page.locator('[data-dress-clear]').click();
  await expectAll('south-indian-necklace');

  // The wardrobe is remembered even with nothing on.
  await person(page, 'girl').click();
  await showGroup(page, 'indian');
  await page.reload();
  await openCard(page);
  expect(await getView(page)).toBe('start');
  expect(await wardrobe()).toBe('south-indian');
});

test('Dress Up: a piece in flight lands on the wardrobe it was meant for', async ({ page }) => {
  await startDressing(page);
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-dress-tile="western-shirt"]')!.click();
    document.querySelector<HTMLElement>('[data-dress-group="east-asian"]')!.click();
  });
  expect((await getLook(page)).outfit).toEqual({});
  await expect(ghost(page)).toHaveCount(0);
  expect((await getLook(page)).outfit).toEqual({});
  await showGroup(page, 'western');
  expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');
});

test('Dress Up: a save with mixed clothes opens with each piece in its wardrobe', async ({
  page,
}) => {
  const necklace = { id: 'south-indian-necklace', color: '#d9a520' };
  const haori = { id: 'japanese-haori', color: '#2f4b7c' };
  const tie = { id: 'western-tie', color: '#e0685a' };
  const mixed = { neck: necklace, over: haori };
  await openStored(page, {
    draft: { person: 'girl', skin: 'tan', outfit: mixed },
    otherOutfit: { neck: tie },
    looks: [{ id: 1, person: 'girl', skin: 'tan', outfit: mixed }],
    nextId: 2,
  });
  expect(await getView(page)).toBe('dressing');
  const ids = async () => Object.values((await getLook(page)).outfit).map((worn) => worn.id);
  expect(await ids()).toEqual([necklace.id]);
  await showGroup(page, 'east-asian');
  expect(await ids()).toEqual([haori.id]);
  await showGroup(page, 'western');
  expect(await ids()).toEqual([]);
  await person(page, 'boy').click();
  expect(await ids()).toEqual([tie.id]);

  // The look from the lookbook is still whole, and shows in the wardrobe of its first piece.
  await openLookbook(page);
  await looksOnWall(page).click();
  await page.locator('[data-dress-dont-save]').click();
  expect(await page.evaluate(() => window.__dressUp!.getWardrobe())).toBe('south-indian');
  expect((await ids()).sort()).toEqual([haori.id, necklace.id].sort());
  await expect(page.locator('[data-dress-doll] [data-dress-worn]')).toHaveCount(2);
});

test('Dress Up: a worn piece from outside the tray can be recoloured', async ({ page }) => {
  await openStoredSkirt(page);
  await expect(tile(page, 'western-skirt')).toHaveCount(0);
  await page.locator('[data-dress-color="#4f9a78"]').click();
  expect(await getLook(page)).toEqual({
    person: 'boy',
    skin: 'brown',
    outfit: { bottom: { id: 'western-skirt', color: '#4f9a78' } },
  });
});

test('Dress Up: the start screen can be revisited without losing the clothes', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-home]').click();
  expect(await getView(page)).toBe('start');
  await page.locator('[data-dress-skin="light"]').click();
  await page.locator('[data-dress-wardrobe="western"]').click();
  const look = await getLook(page);
  expect(look.skin).toBe('light');
  expect(look.outfit.top?.id).toBe('western-shirt');
});

test('Dress Up: Surprise dresses the person and Start over undresses them', async ({ page }) => {
  await startDressing(page);
  for (let i = 0; i < 6; i += 1) {
    await page.locator('[data-dress-surprise]').click();
    const { outfit } = await getLook(page);
    expect(Boolean(outfit.full) || Boolean(outfit.top && outfit.bottom)).toBe(true);
  }
  await page.locator('[data-dress-clear]').click();
  expect((await getLook(page)).outfit).toEqual({});
  // The dots go back to the tray's first piece, the shirt.
  await expect(page.locator('[data-dress-color="#f6b8c4"]')).toBeVisible();
});

test('Dress Up: an unfinished outfit survives leaving the game and a reload', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-color="#bfe3a0"]').click();
  const look = await getLook(page);
  await page.locator('[data-dress-exit]').click();

  await openCard(page);
  expect(await getView(page)).toBe('dressing');
  expect(await getLook(page)).toEqual(look);

  await page.reload();
  await openCard(page);
  expect(await getView(page)).toBe('dressing');
  expect(await getLook(page)).toEqual(look);
  await expect(tile(page, 'western-shirt')).toHaveAttribute('aria-pressed', 'true');
});

test('Dress Up: a kept outfit and a saved look open in their own wardrobe', async ({ page }) => {
  const wardrobe = () => page.evaluate(() => window.__dressUp!.getWardrobe());
  await startDressing(page);
  await showGroup(page, 'indian');
  await wear(page, 'south-indian-kasavu-saree');
  await saveLook(page);
  await page.reload();
  await openCard(page);
  expect(await wardrobe()).toBe('south-indian');
  await expect(tile(page, 'south-indian-kasavu-saree')).toHaveAttribute('aria-pressed', 'true');

  await showGroup(page, 'western');
  await wear(page, 'western-dress');
  await page.reload();
  await openCard(page);
  expect(await wardrobe()).toBe('western');

  // Only the outfit in the look's wardrobe matters, and that one is saved, so nothing is asked.
  await openLookbook(page);
  await looksOnWall(page).click();
  expect(await getView(page)).toBe('dressing');
  expect(await wardrobe()).toBe('south-indian');
  await showGroup(page, 'western');
  expect((await getLook(page)).outfit.full?.id).toBe('western-dress');
});

test('Dress Up: the start screen shows each wardrobe on the person chosen', async ({ page }) => {
  await openGame(page);
  const shown = (id: string) =>
    page
      .locator(`[data-dress-wardrobe="${id}"] [data-dress-worn]`)
      .evaluateAll((parts) => parts.map((part) => part.getAttribute('data-dress-worn')));
  expect(await shown('south-indian')).toEqual(['shoes', 'full', 'neck', 'hair']);
  expect(await shown('japanese')).toEqual(['shoes', 'full', 'hair']);
  await page.locator('[data-dress-person="boy"]').click();
  expect(await shown('south-indian')).toEqual(['shoes', 'bottom', 'top', 'over']);
  expect(await shown('japanese')).toEqual(['shoes', 'full', 'over']);
  await page.locator('[data-dress-wardrobe="south-indian"]').click();
  await expect(tile(page, 'south-indian-mundu')).toBeVisible();
  await expect(page.locator('[data-dress-group="indian"]')).toHaveText('South Indian');
  await expect(page.locator('[data-dress-group="east-asian"]')).toHaveText('Japanese');
});

test('Dress Up: an undressed draft opens the start screen with its person and skin', async ({
  page,
}) => {
  await startDressing(page);
  await page.locator('[data-dress-person="boy"]').click();
  await page.locator('[data-dress-exit]').click();
  await openCard(page);
  expect(await getView(page)).toBe('start');
  await expect(page.locator('[data-dress-person="boy"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Dress Up: play goes on when the save cannot be written', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startDressing(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await wear(page, 'western-shirt');
  await wear(page, 'western-trousers');
  await expect(page.locator('[data-dress-doll] [data-dress-worn]')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('Dress Up: a tile dragged to the person snaps on', async ({ page }) => {
  await startDressing(page);
  const to = await stageCenter(page);
  await dragTile(page, 'western-shirt', to);
  await expect(page.locator('[data-dress-stage]')).toHaveClass(/is-target/);
  // The piece itself, not the doll-sized picture that carries it, is under the pointer.
  const held = await center(page, '.dress-ghost > g');
  expect(Math.hypot(held.x - to.x, held.y - to.y)).toBeLessThan(2);

  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  await expect(page.locator('[data-dress-stage]')).not.toHaveClass(/is-target/);
  expect((await getLook(page)).outfit).toEqual({ top: { id: 'western-shirt', color: '#ffffff' } });
});

test('Dress Up: a tile dropped on the tray is not worn, and buttons under it stay quiet', async ({
  page,
}) => {
  await startDressing(page);
  for (const to of [
    await trayCenter(page),
    await center(page, '[data-dress-surprise]'),
    await center(page, '[data-dress-tile="western-shirt"]'),
  ]) {
    await dragTile(page, 'western-dress', to);
    await expect(ghost(page)).toHaveCount(1);
    await page.mouse.up();
    await expect(ghost(page)).toHaveCount(0);
    expect((await getLook(page)).outfit).toEqual({});
  }
  // Letting go over a button on the stage is a drop on the person, not a press of the button.
  await dragTile(page, 'western-dress', await center(page, '[data-dress-exit]'));
  await page.mouse.up();
  await expect(tile(page, 'western-dress')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#dress-screen')).toBeVisible();
  // The click after the drag was swallowed; the next one is not.
  await page.locator('[data-dress-clear]').click();
  expect((await getLook(page)).outfit).toEqual({});
});

test('Dress Up: a worn piece can be moved about on the person or dragged off', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  const worn = page.locator('[data-dress-doll] [data-dress-worn="top"]');

  await drag(page, await wornSpot(page, 'top'), { x: 40, y: 400 });
  await expect(worn).toHaveCSS('visibility', 'hidden');
  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  await expect(worn).toHaveCSS('visibility', 'visible');
  expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');

  await drag(page, await wornSpot(page, 'top'), await trayCenter(page));
  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  expect((await getLook(page)).outfit).toEqual({});
});

test('Dress Up: a tap flies the piece on; a tap on the person only selects a worn piece', async ({
  page,
}) => {
  await startDressing(page);
  await noteRelease(page);
  // A little wobble is still a tap.
  const from = await center(page, '[data-dress-tile="western-shirt"]');
  await drag(page, from, { x: from.x + 5, y: from.y });
  await page.mouse.up();
  expect(await releaseNote(page)).toBe('1 flying, 0 worn');
  await expect(tile(page, 'western-shirt')).toHaveAttribute('aria-pressed', 'true');

  await tile(page, 'western-skirt').click();
  await expect(tile(page, 'western-skirt')).toHaveClass(/is-selected/);
  const { outfit } = await getLook(page);
  const shirt = await wornSpot(page, 'top');
  await page.waitForTimeout(DOUBLE_TAP_OVER_MS);
  await page.mouse.click(shirt.x, shirt.y);
  await expect(tile(page, 'western-shirt')).toHaveClass(/is-selected/);
  await expect(ghost(page)).toHaveCount(0);
  expect((await getLook(page)).outfit).toEqual(outfit);
});

test('Dress Up: a second finger and the keyboard are ignored during a drag', async ({ page }) => {
  await startDressing(page);
  await dragTile(page, 'western-shirt', await stageCenter(page));
  await tile(page, 'western-dress').evaluate((el) => {
    const { x, y } = el.getBoundingClientRect();
    const at = { clientX: x + 20, clientY: y + 20 };
    const finger = { bubbles: true, pointerId: 77, pointerType: 'touch', ...at };
    el.dispatchEvent(new PointerEvent('pointerdown', finger));
    el.dispatchEvent(new PointerEvent('pointermove', { ...finger, clientX: 60, clientY: 300 }));
    el.dispatchEvent(new PointerEvent('pointerup', { ...finger, clientX: 60, clientY: 300 }));
    document
      .querySelector('[data-dress-surprise]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  });
  await tile(page, 'western-skirt').focus();
  await page.keyboard.press('Enter');
  await expect(ghost(page)).toHaveCount(1);
  expect((await getLook(page)).outfit).toEqual({});

  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  expect(Object.values((await getLook(page)).outfit).map((worn) => worn.id)).toEqual([
    'western-shirt',
  ]);
});

test('Dress Up: the right mouse button does not drag', async ({ page }) => {
  await startDressing(page);
  const from = await center(page, '[data-dress-tile="western-shirt"]');
  const to = await stageCenter(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.up({ button: 'right' });
  expect((await getLook(page)).outfit).toEqual({});
});

const INTERRUPTIONS: Record<string, (page: Page) => Promise<unknown>> = {
  pointercancel: (page) =>
    page.locator('#dress-screen').evaluate((el) => {
      el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 }));
    }),
  blur: (page) => page.evaluate(() => window.dispatchEvent(new Event('blur'))),
  resize: (page) => page.setViewportSize({ width: 1000, height: 700 }),
  'hiding the page': (page) =>
    page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Reflect.deleteProperty(document, 'hidden');
    }),
  'losing the pointer': async (page) => {
    await page.locator('#dress-screen').evaluate((el) => el.releasePointerCapture(1));
    // The browser reports the loss with the next pointer event.
    await page.mouse.move(700, 300);
  },
  // The card is behind the game; opening it closes the game that is showing and starts it again.
  'leaving the game': (page) =>
    page.locator('[data-game-id="dress-up"]').evaluate((el: HTMLElement) => el.click()),
};

test('Dress Up: a finger can drag thin pieces off on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await startDressing(page);
  await page.locator('[data-dress-person="boy"]').click();
  for (const id of ['western-shirt', 'western-trousers', 'western-sneakers', 'western-tie']) {
    await wear(page, id);
  }
  const box = async (slot: string) =>
    (await page.locator(`[data-dress-doll] [data-dress-worn="${slot}"]`).boundingBox())!;
  const [shirt, trousers, shoes, tie] = [
    await box('top'),
    await box('bottom'),
    await box('shoes'),
    await box('neck'),
  ];
  const wornIds = async () =>
    Object.values((await getLook(page)).outfit).map((worn) => worn.id.replace('western-', ''));
  const pullOff = async (from: Point) => {
    await drag(page, from, await trayCenter(page));
    await page.mouse.up();
    await expect(ghost(page)).toHaveCount(0);
  };

  // Well inside the big pieces, away from the small ones, the big ones come off.
  await pullOff({ x: shirt.x + 5, y: shirt.y + 18 });
  expect((await wornIds()).sort()).toEqual(['sneakers', 'tie', 'trousers']);
  await wear(page, 'western-shirt');
  await pullOff({ x: trousers.x + trousers.width / 4, y: trousers.y + trousers.height / 2 });
  expect((await wornIds()).sort()).toEqual(['shirt', 'sneakers', 'tie']);
  await wear(page, 'western-trousers');

  await pullOff({ x: tie.x - 15, y: tie.y + tie.height / 2 });
  expect(await wornIds()).not.toContain('tie');
  await pullOff({ x: shoes.x + shoes.width / 2, y: shoes.y - 6 });
  expect((await wornIds()).sort()).toEqual(['shirt', 'trousers']);
});

test('Dress Up: a necklace, an angavastram and what is under them come off a small phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await startDressing(page);
  await showGroup(page, 'indian');
  const pullOff = async (from: Point) => {
    await drag(page, from, await trayCenter(page));
    await page.mouse.up();
    await expect(ghost(page)).toHaveCount(0);
    return Object.keys((await getLook(page)).outfit).sort();
  };
  const worn = (slot: string) => center(page, `[data-dress-doll] [data-dress-worn="${slot}"]`);

  await wear(page, 'south-indian-silk-saree');
  await wear(page, 'south-indian-necklace');
  // The saree can be taken hold of below the necklace, and the necklace a finger's width off it.
  expect(await pullOff(await worn('full'))).toEqual(['neck']);
  await wear(page, 'south-indian-silk-saree');
  const necklace = await worn('neck');
  expect(await pullOff({ x: necklace.x - 20, y: necklace.y })).toEqual(['full']);

  await page.locator('[data-dress-person="boy"]').click();
  for (const id of ['south-indian-jubba', 'south-indian-mundu', 'south-indian-angavastram']) {
    await wear(page, id);
  }
  const jubba = (await page.locator('[data-dress-doll] [data-dress-worn="top"]').boundingBox())!;
  // The jubba by its free side, and the angavastram by its middle.
  const side = { x: jubba.x + jubba.width / 4, y: jubba.y + jubba.height / 2 };
  expect(await pullOff(side)).toEqual(['bottom', 'over']);
  await wear(page, 'south-indian-jubba');
  expect(await pullOff(await worn('over'))).toEqual(['bottom', 'top']);
});

test('Dress Up: a haori and the kimono or jinbei under it come off a small phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await startDressing(page);
  await showGroup(page, 'east-asian');
  const at = async (slot: string, across: number, down: number) => {
    const box = (await page
      .locator(`[data-dress-doll] [data-dress-worn="${slot}"]`)
      .boundingBox())!;
    return { x: box.x + box.width * across, y: box.y + box.height * down };
  };
  const pullOff = async (from: Point) => {
    await drag(page, from, await trayCenter(page));
    await page.mouse.up();
    await expect(ghost(page)).toHaveCount(0);
    return Object.keys((await getLook(page)).outfit).sort();
  };

  await wear(page, 'japanese-kimono');
  await wear(page, 'japanese-haori');
  // The kimono below the haori, and the haori by a sleeve.
  expect(await pullOff(await at('full', 0.5, 0.8))).toEqual(['over']);
  await wear(page, 'japanese-kimono');
  expect(await pullOff(await at('over', 0.15, 0.4))).toEqual(['full']);

  await wear(page, 'japanese-jinbei-top');
  await wear(page, 'japanese-jinbei-shorts');
  await wear(page, 'japanese-haori');
  // The jinbei top shows only in the opening of the haori.
  expect(await pullOff(await at('over', 0.5, 0.3))).toEqual(['bottom', 'over']);
  await wear(page, 'japanese-jinbei-top');
  expect(await pullOff(await at('over', 0.15, 0.4))).toEqual(['bottom', 'top']);
});

test('Dress Up: a cap has room beside the buttons on a squarish desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1024 });
  await startDressing(page);
  await person(page, 'boy').click();
  await wear(page, 'western-cap');
  const gap = await page.locator('[data-dress-doll] [data-dress-worn="hair"]').evaluate((worn) => {
    const cap = worn.getBoundingClientRect();
    const lefts = [...document.querySelectorAll('.dress-exit, .dress-stage button')]
      .map((button) => button.getBoundingClientRect())
      .filter((box) => box.left > cap.left && box.top < cap.bottom && box.bottom > cap.top)
      .map(({ left }) => left);
    return Math.min(...lefts) - cap.right;
  });
  expect(gap).toBeGreaterThanOrEqual(10);
});

test('Dress Up: a finger can take hold of shoes over the full 44 px on the smallest phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await startDressing(page);
  for (const [group, id] of [
    ['western', 'western-sneakers'],
    ['indian', 'south-indian-sandals'],
    ['east-asian', 'japanese-geta'],
  ] as const) {
    await showGroup(page, group);
    const stage = (await page.locator('[data-dress-doll]').boundingBox())!;
    const bottom = stage.y + stage.height;
    for (const y of [bottom - 43, bottom - 1]) {
      await wear(page, id);
      const shoes = await center(page, '[data-dress-doll] [data-dress-worn="shoes"]');
      await drag(page, { x: shoes.x, y }, await trayCenter(page));
      await page.mouse.up();
      await expect(ghost(page)).toHaveCount(0);
      expect((await getLook(page)).outfit, `${id} at ${bottom - y} px`).toEqual({});
    }
  }
});

test('Dress Up: the middle of a skirt is never the shoes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await startDressing(page);
  await wear(page, 'western-skirt');
  await wear(page, 'western-sneakers');
  await drag(
    page,
    await center(page, '[data-dress-doll] [data-dress-worn="bottom"]'),
    await trayCenter(page),
  );
  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  expect(Object.keys((await getLook(page)).outfit)).toEqual(['shoes']);
});

test('Dress Up: a press the browser will not track does not block the screen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startDressing(page);
  // No such pointer exists, so capturing it throws.
  await tile(page, 'western-shirt').evaluate((el) =>
    el.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerId: 77, pointerType: 'touch' }),
    ),
  );
  await page
    .locator('[data-dress-person="boy"]')
    .evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
  expect((await getLook(page)).person).toBe('boy');
  expect(errors).toEqual([]);
});

test('Dress Up: a tile piece let go off the person glides back to its tile', async ({ page }) => {
  await startDressing(page);
  // Holds every animation just before its end.
  await page.evaluate(() => {
    const { animate } = Element.prototype;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      animation.pause();
      animation.currentTime = 169;
      return animation;
    };
  });
  await dragTile(page, 'western-shirt', await center(page, '[data-dress-tile="western-dress"]'));
  await page.mouse.up();
  const home = await center(page, '[data-dress-tile="western-shirt"]');
  const back = await center(page, '.dress-ghost > g');
  expect(Math.hypot(back.x - home.x, back.y - home.y)).toBeLessThan(10);

  await ghost(page).evaluate((el) => el.getAnimations().forEach((animation) => animation.finish()));
  await expect(ghost(page)).toHaveCount(0);
  expect((await getLook(page)).outfit).toEqual({});
});

test('Dress Up: putting a worn piece back down changes and saves nothing', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await wear(page, 'western-skirt');
  const look = await getLook(page);
  await countSaves(page);
  await drag(page, await wornSpot(page, 'top'), { x: 60, y: 500 });
  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  await expect(tile(page, 'western-shirt')).toHaveClass(/is-selected/);
  await expect(page.locator('[data-dress-doll] [data-dress-worn="top"]')).toHaveCSS(
    'visibility',
    'visible',
  );
  expect(await getLook(page)).toEqual(look);
  expect(await savesSoFar(page)).toBe(0);
});

test('Dress Up: tiles cancel the release of Space themselves', async ({ page }) => {
  await startDressing(page);
  await page.evaluate(() =>
    // On the document, so before the shared input manager on the window.
    document.addEventListener('keyup', (event) => {
      document.body.dataset.keyup = String(event.defaultPrevented);
    }),
  );
  await tile(page, 'western-shirt').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('body')).toHaveAttribute('data-keyup', 'true');
  await expect(tile(page, 'western-shirt')).toHaveAttribute('aria-pressed', 'true');
});

for (const [name, interrupt] of Object.entries(INTERRUPTIONS)) {
  test(`Dress Up: ${name} during a drag puts the piece back`, async ({ page }) => {
    await startDressing(page);
    await wear(page, 'western-shirt');
    await drag(page, await wornSpot(page, 'top'), await trayCenter(page));
    await expect(ghost(page)).toHaveCount(1);
    await expect(page.locator('#dress-screen')).toHaveClass(/is-dragging/);

    await interrupt(page);
    await expect(page.locator('#dress-screen')).not.toHaveClass(/is-dragging/);
    await expect(ghost(page)).toHaveCount(0);
    const worn = page.locator('[data-dress-doll] [data-dress-worn="top"]');
    await expect(worn).toHaveCSS('visibility', 'visible');
    await page.mouse.up();
    expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');

    await drag(page, await wornSpot(page, 'top'), await trayCenter(page));
    await page.mouse.up();
    await expect(worn).toHaveCount(0);
    expect((await getLook(page)).outfit).toEqual({});
  });
}

test('Dress Up: pressing a button while a piece is landing keeps the piece', async ({ page }) => {
  await startDressing(page);
  await dragTile(page, 'western-shirt', await stageCenter(page));
  await page.mouse.up();
  await page.locator('[data-dress-exit]').evaluate((el: HTMLElement) => el.click());
  await waitForScreen(page, 'games');
  await expect(ghost(page)).toHaveCount(0);
  expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');
});

test('Dress Up: a worn piece from outside the tray can be dragged off', async ({ page }) => {
  await openStoredSkirt(page);
  await drag(page, await wornSpot(page, 'bottom'), await trayCenter(page));
  await page.mouse.up();
  await expect(page.locator('[data-dress-doll] [data-dress-worn="bottom"]')).toHaveCount(0);
  expect((await getLook(page)).outfit).toEqual({});
});

test.describe('Dress Up with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('Dress Up: a dropped or tapped piece is on at once', async ({ page }) => {
    await startDressing(page);
    await dragTile(page, 'western-shirt', await stageCenter(page));
    await noteRelease(page);
    await page.mouse.up();
    expect(await releaseNote(page)).toBe('0 flying, 1 worn');

    await tile(page, 'western-skirt').click();
    expect(await releaseNote(page)).toBe('0 flying, 2 worn');

    await dragTile(page, 'western-sun-hat', await trayCenter(page));
    await page.mouse.up();
    expect(await releaseNote(page)).toBe('0 flying, 2 worn');
  });
});

test.describe('Dress Up by touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('Dress Up: a finger drags a piece on without scrolling the page', async ({ page }) => {
    await startDressing(page);
    const from = await center(page, '[data-dress-tile="western-shirt"]');
    const to = await stageCenter(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });

    await touch('touchStart', [from]);
    for (let step = 1; step <= 8; step += 1) {
      const x = from.x + ((to.x - from.x) * step) / 8;
      await touch('touchMove', [{ x, y: from.y + ((to.y - from.y) * step) / 8 }]);
    }
    await expect(ghost(page)).toHaveCount(1);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await touch('touchEnd', []);
    await expect(ghost(page)).toHaveCount(0);
    expect((await getLook(page)).outfit.top?.id).toBe('western-shirt');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});

test('Dress Up: opening the game moves focus into the screen it shows', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('.dress-start [data-dress-person="girl"]')).toBeFocused();
  await page.locator('[data-dress-wardrobe="western"]').click();
  await wear(page, 'western-sweater');
  await page.locator('[data-dress-exit]').click();
  await openCard(page);
  await expect(page.locator('[data-dress-tile]').first()).toBeFocused();
});

test('Dress Up: focus goes to the first tile when its own control disappears', async ({ page }) => {
  await startDressing(page);
  await tile(page, 'western-skirt').focus();
  await page.locator('[data-dress-person="boy"]').evaluate((el: HTMLElement) => el.click());
  await expect(tile(page, 'western-skirt')).toHaveCount(0);
  await expect(page.locator('[data-dress-tile]').first()).toBeFocused();
});

test('Dress Up: unknown values in the page are ignored', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  const look = await getLook(page);
  const tamper = (selector: string, key: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el: HTMLElement, name) => {
        el.dataset[name] = '"><img src=x>';
        el.click();
      }, key);
  await tamper('[data-dress-color][aria-pressed="false"]', 'dressColor');
  await tamper('[data-dress-person="boy"]', 'dressPerson');
  await page.locator('[data-dress-home]').click();
  await tamper('[data-dress-skin="light"]', 'dressSkin');
  expect(await getLook(page)).toEqual(look);
});

test('Dress Up: opening a wardrobe does not write a save', async ({ page }) => {
  await openGame(page);
  await countSaves(page);
  await page.locator('[data-dress-wardrobe="western"]').click();
  await page.locator('[data-dress-group]').first().click();
  expect(await savesSoFar(page)).toBe(0);
  // The counter does see a real change.
  await wear(page, 'western-shirt');
  expect(await savesSoFar(page)).toBe(1);
});

for (const size of SIZES) {
  test(`Dress Up: the buttons leave worn hats free at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await startDressing(page);
    for (const [person, hat] of [
      ['girl', 'western-sun-hat'],
      ['boy', 'western-cap'],
      ['girl', 'south-indian-jasmine'],
      ['girl', 'japanese-hair-flower'],
    ]) {
      await page.locator(`[data-dress-person="${person}"]`).click();
      await showGroup(
        page,
        GROUPS.find((group) => hat.startsWith(WARDROBE_OF[group]))!,
      );
      await wear(page, hat);
      const covering = await page
        .locator('[data-dress-doll] [data-dress-worn="hair"]')
        .evaluate((worn) => {
          const hatBox = worn.getBoundingClientRect();
          return [...document.querySelectorAll('#dress-screen button')]
            .filter((button) => {
              const box = button.getBoundingClientRect();
              return (
                box.width > 0 &&
                box.left < hatBox.right &&
                box.right > hatBox.left &&
                box.top < hatBox.bottom &&
                box.bottom > hatBox.top
              );
            })
            .map((button) => button.textContent!.trim());
        });
      expect(covering).toEqual([]);
    }
  });

  test(`Dress Up: no piece lies under a stage button at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await startDressing(page);
    for (const group of GROUPS) {
      for (const person of ['girl', 'boy']) {
        await page.locator(`[data-dress-person="${person}"]`).click();
        const ids = await showGroup(page, group);
        for (const id of ids) {
          await wear(page, id);
          // Looks at the cloth itself: the box around a saree has empty corners.
          const covered = await page
            .locator('.dress-stage button, .dress-exit')
            .evaluateAll((buttons) =>
              buttons.flatMap((button) => {
                const { left, top, width, height } = button.getBoundingClientRect();
                for (let x = left + 1; x < left + width; x += 3) {
                  for (let y = top + 1; y < top + height; y += 3) {
                    const under = document.elementsFromPoint(x, y);
                    if (under.some((el) => el.closest('[data-dress-doll] [data-dress-worn]'))) {
                      return [button.textContent!.trim()];
                    }
                  }
                }
                return [];
              }),
            );
          expect(covered, id).toEqual([]);
          await page.locator('[data-dress-clear]').click();
        }
      }
    }
  });

  test(`Dress Up: nothing moves for a piece with few colours at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await startDressing(page);
    await showGroup(page, 'indian');
    const layout = () =>
      page.locator('.dress-stage, [data-dress-tile], .dress-actions').evaluateAll((parts) =>
        parts.map((part) => {
          const { x, y, width, height } = part.getBoundingClientRect();
          return [x, y, width, height].map(Math.round);
        }),
      );
    await wear(page, 'south-indian-sandals');
    const before = await layout();
    await wear(page, 'south-indian-jasmine');
    await expect(page.locator('[data-dress-color]')).toHaveCount(4);
    expect(await layout()).toEqual(before);
  });

  test(`Dress Up: fits ${size.width}x${size.height} with big enough buttons`, async ({ page }) => {
    await page.setViewportSize(size);
    await openGame(page);
    await expectNoOverflow(page);
    expect(await badButtons(page, size.dot)).toEqual([]);

    await page.locator('[data-dress-wardrobe="western"]').click();
    for (const [person, group, first] of [
      ['girl', 'western', 'Shirt'],
      ['boy', 'western', 'Shirt'],
      ['girl', 'indian', 'Silk saree'],
      ['boy', 'indian', 'Jubba'],
      ['girl', 'east-asian', 'Kimono'],
      ['boy', 'east-asian', 'Hakama outfit'],
    ]) {
      await page.locator(`[data-dress-person="${person}"]`).click();
      await page.locator(`[data-dress-group="${group}"]`).click();
      await expect(page.locator('[data-dress-done]')).toBeVisible();
      await expectNoOverflow(page);
      expect(await badButtons(page, size.dot)).toEqual([]);
      const { rows, inside } = await dotRows(page);
      expect(inside).toBe(true);
      expect(rows).toEqual(size.dotRows);
      await expect(page.locator('.dress-colors-label')).toHaveText(`${first} colour`);
      const cutOff = await page
        .locator('[data-dress-tile]')
        .evaluateAll((tiles) =>
          tiles
            .filter((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
            .map((el) => el.textContent!.trim()),
        );
      expect(cutOff).toEqual([]);
      const tray = await page
        .locator('.dress-tray')
        .evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]);
      expect(Math.max(...tray)).toBeLessThanOrEqual(0);
      const squeezed = await page.locator('.dress-actions .dress-btn').evaluateAll((buttons) =>
        buttons
          .filter((button) => {
            const text = document.createRange();
            text.selectNodeContents(button);
            const lines = new Set([...text.getClientRects()].map(({ top }) => top)).size;
            return lines > 1 || button.scrollWidth > button.clientWidth;
          })
          .map((button) => button.textContent),
      );
      expect(squeezed).toEqual([]);
    }
  });
}

for (const size of SIZES) {
  test(`Dress Up: a region row fits ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await startDressing(page);
    for (const [group, names] of [
      ['east-asian', ['Japanese', 'Chinese']],
      ['east-asian', ['Japanese', 'Chinese', 'Vietnamese']],
      ['indian', ['South Indian', 'West Indian']],
      ['indian', ['South Indian', 'West Indian', 'North Indian', 'East Indian']],
    ] as const) {
      await showGroup(page, group);
      // No group has two wardrobes yet, so their buttons are made here.
      await page.locator('[data-dress-regions]').evaluate((row, labels) => {
        row.innerHTML = labels
          .map((label) => `<button class="dress-tab" type="button">${label}</button>`)
          .join('');
      }, names);
      await expectNoOverflow(page);
      expect(await badButtons(page, size.dot)).toEqual([]);
      expect((await dotRows(page)).inside).toBe(true);
      const cutOff = await page
        .locator('.dress-tray, [data-dress-tile], [data-dress-regions] button')
        .evaluateAll((parts) =>
          parts
            .filter((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
            .map((el) => el.textContent!.trim()),
        );
      expect(cutOff).toEqual([]);
      await page.locator('[data-dress-regions]').evaluate((row) => row.replaceChildren());
    }
  });
}

const DONE_CARD = '[data-dress-card="done"]';
const ASK_CARD = '[data-dress-card="save-first"]';
/** Longer than a new card's buttons ignore input. */
const GRACE_OVER_MS = 750;

const looksOnWall = (page: Page) => page.locator('[data-dress-look]');
const person = (page: Page, id: string) => page.locator(`[data-dress-person="${id}"]`);

async function savedLooks(page: Page): Promise<{ id: number; person: string; outfit: object }[]> {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.includes('dress-up-save'));
    return key ? JSON.parse(localStorage.getItem(key)!).looks : [];
  });
}

async function pressDone(page: Page) {
  await page.locator('[data-dress-done]').click();
  await expect(page.locator(DONE_CARD)).toBeVisible();
}

/** Saves what is worn and goes on dressing. */
async function saveLook(page: Page) {
  await pressDone(page);
  await page.locator('[data-dress-keep]').click();
  await expect(page.locator(DONE_CARD)).toHaveCount(0);
}

async function openLookbook(page: Page) {
  await page.locator('[data-dress-open-lookbook]').click();
  expect(await getView(page)).toBe('lookbook');
}

const TOPS = ['western-shirt', 'western-sweater', 'western-jacket'];

/** Fills the lookbook with this many looks of the girl and opens the game on the start screen. */
async function openWithLooks(page: Page, count: number) {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-clear]').click();
  await page.evaluate(
    ([total, tops]) => {
      const key = Object.keys(localStorage).find((name) => name.includes('dress-up-save'))!;
      const looks = Array.from({ length: total }, (_, i) => ({
        id: total - i,
        person: 'girl',
        skin: ['light', 'tan', 'brown', 'deep'][i % 4],
        outfit: {
          top: { id: tops[i % 3], color: '' },
          hair: { id: 'western-sun-hat', color: '' },
        },
      }));
      const save = JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(key, JSON.stringify({ ...save, looks, nextId: total + 1 }));
    },
    [count, TOPS] as const,
  );
  await page.reload();
  await openCard(page);
  expect(await getView(page)).toBe('start');
}

test('Dress Up: Done twirls, saves the look and shows the card', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-dress');
  await page.locator('[data-dress-done]').click();
  await expect(page.locator('.dress-confetti i').first()).toBeAttached();
  await expect(page.locator(DONE_CARD)).toHaveCount(0);
  await expect(page.locator(DONE_CARD)).toBeVisible();
  await expect(page.locator(DONE_CARD)).toContainText('Ta-da!');
  await expect(page.locator(DONE_CARD)).toContainText('Saved in your lookbook!');
  await expect(page.locator('[data-dress-keep]')).toBeFocused();

  await page.locator(`${DONE_CARD} [data-dress-open-lookbook]`).click();
  await expect(looksOnWall(page)).toHaveCount(1);
  await page.locator('[data-dress-lookbook-back]').click();
  expect(await getView(page)).toBe('dressing');
  await page.locator('[data-dress-exit]').click();
  const stats = page.locator('[data-game-id="dress-up"]');
  await expect(stats).toContainText(/Looks saved\s*1/i);
});

test('Dress Up: the twirl never shows the clothes mirrored', async ({ page }) => {
  await startDressing(page);
  await showGroup(page, 'east-asian');
  await wear(page, 'japanese-kimono');
  await page.locator('[data-dress-done]').click();
  const { duration, widths, sideways } = await page
    .locator('[data-dress-doll]')
    .evaluate((doll) => {
      const [animation] = doll.getAnimations();
      animation.pause();
      const total = Number(animation.effect!.getComputedTiming().duration);
      const matrices = Array.from({ length: total }, (_, ms) => {
        animation.currentTime = ms;
        return new DOMMatrix(getComputedStyle(doll).transform);
      });
      animation.finish();
      return {
        duration: total,
        widths: matrices.map(({ a }) => a),
        sideways: matrices.some(({ b, c, d }) => b !== 0 || c !== 0 || d !== 1),
      };
    });
  expect(duration).toBe(1100);
  expect(sideways).toBe(false);
  expect(Math.min(...widths)).toBeGreaterThan(0);
  expect(Math.max(...widths)).toBeLessThanOrEqual(1);
  // Edge-on twice, with the whole front in between.
  const thin = widths.map((width) => width < 0.15);
  expect(thin.filter((isThin, i) => isThin && !thin[i - 1])).toHaveLength(2);
  expect(Math.max(...widths.slice(thin.indexOf(true), thin.lastIndexOf(true)))).toBeGreaterThan(
    0.98,
  );
  await expect(page.locator(DONE_CARD)).toBeVisible();
});

test('Dress Up: from a saree to the lookbook and back by way of Japan', async ({ page }) => {
  await openGame(page);
  await person(page, 'girl').click();
  await page.locator('[data-dress-wardrobe="south-indian"]').click();
  for (const id of ['kasavu-saree', 'jasmine', 'sandals']) await wear(page, `south-indian-${id}`);
  const saree = await getLook(page);
  expect(Object.keys(saree.outfit).sort()).toEqual(['full', 'hair', 'shoes']);
  const drawing = () => page.locator('[data-dress-doll]').innerHTML();
  const drawn = await drawing();
  await saveLook(page);

  await showGroup(page, 'east-asian');
  expect((await getLook(page)).outfit).toEqual({});
  await openLookbook(page);
  await expect(looksOnWall(page)).toHaveCount(1);
  await looksOnWall(page).click();
  expect(await getView(page)).toBe('dressing');
  expect(await page.evaluate(() => window.__dressUp!.getWardrobe())).toBe('south-indian');
  expect(await getLook(page)).toEqual(saree);
  expect(await drawing()).toBe(drawn);
});

test('Dress Up: Done on the look saved last does not save it again', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-dress');
  await saveLook(page);
  await expect(page.locator('[data-dress-done]')).toBeFocused();
  await pressDone(page);
  await expect(page.locator(DONE_CARD)).toContainText('Saved in your lookbook!');
  expect(await savedLooks(page)).toHaveLength(1);
});

test('Dress Up: Done with nothing on twirls without a card or a look', async ({ page }) => {
  await startDressing(page);
  await page.locator('[data-dress-done]').click();
  await expect(page.locator('#dress-screen')).toHaveClass(/is-celebrating/);
  await expect(page.locator('#dress-screen')).not.toHaveClass(/is-celebrating/);
  await expect(page.locator('[data-dress-card]')).toHaveCount(0);
  await wear(page, 'western-shirt');
  expect(await savedLooks(page)).toEqual([]);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`Dress Up: two quick clicks on Done keep the card open (motion: ${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    // Here the card's buttons come up right under Done.
    await page.setViewportSize({ width: 320, height: 568 });
    await startDressing(page);
    await wear(page, 'western-dress');
    const { x, y } = await center(page, '[data-dress-done]');
    await page.mouse.click(x, y);
    await page.mouse.click(x, y);
    await expect(page.locator(DONE_CARD)).toBeVisible();
    // Also when the second one comes just as the card has opened.
    const lookbook = await center(page, `${DONE_CARD} [data-dress-open-lookbook]`);
    await page.mouse.click(lookbook.x, lookbook.y);
    await page
      .locator(`${DONE_CARD} [data-dress-new]`)
      .evaluate((button: HTMLElement) => button.click());
    await expect(page.locator(DONE_CARD)).toBeVisible();
    expect(await getView(page)).toBe('dressing');
    expect(await savedLooks(page)).toHaveLength(1);
    await page.waitForTimeout(GRACE_OVER_MS);
    await page.mouse.click(lookbook.x, lookbook.y);
    expect(await getView(page)).toBe('lookbook');
  });
}

test('Dress Up: a piece still flying when Done is pressed is part of the look', async ({
  page,
}) => {
  await startDressing(page);
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-dress-tile="western-shirt"]')!.click();
    document.querySelector<HTMLElement>('[data-dress-done]')!.click();
  });
  expect((await savedLooks(page))[0].outfit).toEqual({
    top: { id: 'western-shirt', color: '#ffffff' },
  });
  await expect(page.locator(DONE_CARD)).toBeVisible();
});

test('Dress Up: nothing can be dressed during the twirl or behind a card', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  const look = await getLook(page);
  const skirt = await center(page, '[data-dress-tile="western-skirt"]');
  const shirt = await wornSpot(page, 'top');
  const stage = await stageCenter(page);
  const tryAll = async () => {
    await drag(page, skirt, stage);
    await expect(ghost(page)).toHaveCount(0);
    await page.mouse.up();
    await drag(page, shirt, skirt);
    await page.mouse.up();
    await tile(page, 'western-skirt').evaluate((el: HTMLElement) => {
      el.click();
      el.focus();
      for (const key of ['Enter', ' ']) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      }
      const at = { clientX: el.offsetLeft, clientY: el.offsetTop, bubbles: true, pointerId: 1 };
      el.dispatchEvent(new PointerEvent('pointerdown', at));
      el.dispatchEvent(new PointerEvent('pointerup', at));
    });
    await expect(ghost(page)).toHaveCount(0);
    expect(await getLook(page)).toEqual(look);
  };
  await page.locator('[data-dress-done]').click();
  await page
    .locator('[data-dress-doll]')
    .evaluate((doll) => doll.getAnimations().forEach((animation) => animation.pause()));
  await tryAll();
  await expect(page.locator(DONE_CARD)).toHaveCount(0);
  await page
    .locator('[data-dress-doll]')
    .evaluate((doll) => doll.getAnimations().forEach((animation) => animation.finish()));
  await expect(page.locator(DONE_CARD)).toBeVisible();
  await tryAll();
  await page.locator('[data-dress-keep]').click();
  await wear(page, 'western-skirt');
});

test('Dress Up: leaving during the twirl leaves nothing behind', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-done]').click();
  await page.locator('[data-dress-exit]').click();
  await waitForScreen(page, 'games');
  await page.waitForTimeout(1300);
  await expect(page.locator('[data-dress-card], .dress-confetti i')).toHaveCount(0);
  await openCard(page);
  expect(await getView(page)).toBe('dressing');
  await expect(page.locator('#dress-screen')).not.toHaveClass(/is-celebrating|is-settling/);
  await page.locator('[data-dress-surprise]').click();
  expect(await savedLooks(page)).toHaveLength(1);
});

test('Dress Up: Escape closes the Done card like Keep dressing', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  const look = await getLook(page);
  await pressDone(page);
  await page.mouse.click(30, 500);
  await page.keyboard.press('Escape');
  await expect(page.locator(DONE_CARD)).toHaveCount(0);
  await expect(page.locator('[data-dress-done]')).toBeFocused();
  expect(await getLook(page)).toEqual(look);
});

for (const key of ['Enter', 'Space']) {
  test(`Dress Up: holding ${key} on Done does not answer its card`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startDressing(page);
    await wear(page, 'western-shirt');
    await page.locator('[data-dress-done]').focus();
    await page.keyboard.down(key);
    await expect(page.locator('[data-dress-keep]')).toBeFocused();
    await page.waitForTimeout(GRACE_OVER_MS);
    await page.keyboard.down(key);
    await page.keyboard.down(key);
    await expect(page.locator(DONE_CARD)).toBeVisible();
    await page.keyboard.up(key);
    await expect(page.locator(DONE_CARD)).toBeVisible();
    await page.keyboard.press(key);
    await expect(page.locator(DONE_CARD)).toHaveCount(0);
  });
}

test('Dress Up: Space on a card waits out its grace time', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startDressing(page);
  await wear(page, 'western-shirt');
  // All in one go, so well within the grace time.
  const cards = await page.evaluate((card) => {
    const space = { key: ' ', code: 'Space', bubbles: true, cancelable: true };
    document.querySelector<HTMLElement>('[data-dress-done]')!.click();
    document.querySelector('[data-dress-keep]')!.dispatchEvent(new KeyboardEvent('keydown', space));
    return document.querySelectorAll(card).length;
  }, DONE_CARD);
  expect(cards).toBe(1);
  await page.waitForTimeout(GRACE_OVER_MS);
  await page.locator('[data-dress-new]').focus();
  await page.keyboard.press('Space');
  expect(await getView(page)).toBe('start');
});

test('Dress Up: Space removes a look, but does not open the one that moves up right after', async ({
  page,
}) => {
  await openWithLooks(page, 2);
  await openLookbook(page);
  await page.locator('[data-dress-remove]').first().focus();
  await page.keyboard.press('Space');
  await expect(page.locator('[data-dress-remove-no]')).toBeFocused();
  await page.evaluate(() => {
    const space = { key: ' ', code: 'Space', bubbles: true, cancelable: true };
    for (const button of ['[data-dress-remove-yes]', '[data-dress-look]']) {
      document.querySelector(button)!.dispatchEvent(new KeyboardEvent('keydown', space));
    }
  });
  expect(await getView(page)).toBe('lookbook');
  await expect(looksOnWall(page)).toHaveCount(1);
  await page.waitForTimeout(DOUBLE_TAP_OVER_MS);
  await looksOnWall(page).focus();
  await page.keyboard.press('Space');
  expect(await getView(page)).toBe('dressing');
});

test('Dress Up: Start a new look undresses only the person shown', async ({ page }) => {
  await startDressing(page);
  await person(page, 'boy').click();
  await wear(page, 'western-tie');
  const boy = await getLook(page);
  await person(page, 'girl').click();
  await wear(page, 'western-dress');
  await pressDone(page);
  await page.locator('[data-dress-new]').click();
  expect(await getView(page)).toBe('start');
  expect((await getLook(page)).outfit).toEqual({});
  await person(page, 'boy').click();
  expect(await getLook(page)).toEqual(boy);
});

test('Dress Up: a saved look opens as a copy, with its colours', async ({ page }) => {
  await openGame(page);
  await person(page, 'boy').click();
  await page.locator('[data-dress-skin="deep"]').click();
  await page.locator('[data-dress-wardrobe="western"]').click();
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-color="#8ec5e8"]').click();
  const saved = await getLook(page);
  await pressDone(page);
  await page.locator('[data-dress-new]').click();
  await person(page, 'girl').click();
  await page.locator('[data-dress-skin="light"]').click();
  await page.locator('[data-dress-wardrobe="western"]').click();
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-color="#f6b8c4"]').click();
  const { outfit } = await getLook(page);

  // The boy has nothing on, so nothing is asked, whatever the girl is wearing.
  await openLookbook(page);
  await looksOnWall(page).click();
  expect(await getView(page)).toBe('dressing');
  expect(await getLook(page)).toEqual(saved);
  const blue = page.locator('[data-dress-color="#8ec5e8"]');
  await expect(blue).toHaveAttribute('aria-pressed', 'true');
  await person(page, 'girl').click();
  expect((await getLook(page)).outfit).toEqual(outfit);

  await person(page, 'boy').click();
  await wear(page, 'western-trousers');
  await saveLook(page);
  const looks = await savedLooks(page);
  expect(looks).toHaveLength(2);
  expect(looks[1]).toMatchObject({ ...saved });
  expect(Object.keys(looks[1].outfit)).toEqual(['top']);
});

test('Dress Up: opening a look asks about an unsaved outfit first', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-dress');
  const saved = await getLook(page);
  await saveLook(page);
  await wear(page, 'western-shirt');
  const unsaved = await getLook(page);

  await openLookbook(page);
  await looksOnWall(page).click();
  await expect(page.locator(ASK_CARD)).toContainText('Save this one first?');
  await expect(page.locator('[data-dress-save]')).toBeFocused();
  await page.locator('[data-dress-back]').click();
  await expect(page.locator(ASK_CARD)).toHaveCount(0);
  await expect(looksOnWall(page)).toBeFocused();
  expect(await getLook(page)).toEqual(unsaved);

  await looksOnWall(page).click();
  await page.keyboard.press('Escape');
  await expect(page.locator(ASK_CARD)).toHaveCount(0);
  await looksOnWall(page).click();
  await page.locator('[data-dress-dont-save]').click();
  expect(await getView(page)).toBe('dressing');
  expect(await getLook(page)).toEqual(saved);
  expect(await savedLooks(page)).toHaveLength(1);

  await wear(page, 'western-shirt');
  await openLookbook(page);
  await looksOnWall(page).click();
  await page.locator('[data-dress-save]').click();
  expect(await getLook(page)).toEqual(saved);
  const looks = await savedLooks(page);
  expect(looks).toHaveLength(2);
  expect(looks[0]).toMatchObject({ ...unsaved });
});

test('Dress Up: the question is about the outfit of the person not shown', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-dress');
  await saveLook(page);
  await wear(page, 'western-skirt');
  const { outfit } = await getLook(page);
  await person(page, 'boy').click();
  await wear(page, 'western-tie');
  const boy = await getLook(page);

  await openLookbook(page);
  await looksOnWall(page).click();
  await expect(page.locator('.dress-card-picture')).toHaveAttribute(
    'aria-label',
    'Girl wearing Skirt',
  );
  await expect(page.locator('.dress-card-picture [data-dress-worn="bottom"]')).toHaveCount(1);
  await page.locator('[data-dress-save]').click();
  expect((await getLook(page)).outfit).toHaveProperty('full');
  expect((await savedLooks(page))[0]).toMatchObject({ person: 'girl', outfit });
  await person(page, 'boy').click();
  expect(await getLook(page)).toEqual(boy);
});

test('Dress Up: the question is about the outfit in the wardrobe not shown', async ({ page }) => {
  await startDressing(page);
  await showGroup(page, 'indian');
  await wear(page, 'south-indian-silk-saree');
  const saved = await getLook(page);
  await saveLook(page);
  await wear(page, 'south-indian-necklace');
  const unsaved = await getLook(page);
  await showGroup(page, 'east-asian');
  await wear(page, 'japanese-kimono');
  const kimono = await getLook(page);

  await openLookbook(page);
  await looksOnWall(page).click();
  await expect(page.locator('.dress-card-picture')).toHaveAttribute(
    'aria-label',
    'Girl wearing Silk saree, Necklace',
  );
  await page.locator('[data-dress-back]').click();
  expect(await getLook(page)).toEqual(kimono);
  await looksOnWall(page).click();
  await page.locator('[data-dress-save]').click();
  expect(await getLook(page)).toEqual(saved);
  expect((await savedLooks(page))[0]).toMatchObject({ ...unsaved });
  await showGroup(page, 'east-asian');
  expect(await getLook(page)).toEqual(kimono);
});

test('Dress Up: Start a new look leaves the other wardrobes alone', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-dress');
  const western = await getLook(page);
  await showGroup(page, 'east-asian');
  await wear(page, 'japanese-kimono');
  await pressDone(page);
  await page.locator('[data-dress-new]').click();
  await page.locator('[data-dress-wardrobe="japanese"]').click();
  expect((await getLook(page)).outfit).toEqual({});
  await showGroup(page, 'western');
  expect(await getLook(page)).toEqual(western);
});

test('Dress Up: a full lookbook still celebrates and offers no Save', async ({ page }) => {
  const full = 'Your lookbook is full. Take a look out to save a new one.';
  await openWithLooks(page, 48);
  await page.locator('[data-dress-wardrobe="western"]').click();
  await wear(page, 'western-dress');
  const look = await getLook(page);
  await pressDone(page);
  await expect(page.locator(DONE_CARD)).toContainText(full);
  // Starting anew would throw away the only copy.
  await expect(page.locator('[data-dress-new]')).toHaveCount(0);
  await expect(page.locator('[data-dress-keep]')).toBeVisible();
  expect(await savedLooks(page)).toHaveLength(48);
  await page.locator(`${DONE_CARD} [data-dress-open-lookbook]`).click();
  await expect(looksOnWall(page)).toHaveCount(48);

  await looksOnWall(page).last().click();
  await expect(page.locator(ASK_CARD)).toContainText(full);
  await expect(page.locator('[data-dress-save]')).toHaveCount(0);
  await expect(page.locator('[data-dress-back]')).toBeFocused();
  await page.locator('[data-dress-back]').click();
  expect(await getLook(page)).toEqual(look);
  expect(await savedLooks(page)).toHaveLength(48);
});

test('Dress Up: a look is removed only after Yes', async ({ page }) => {
  await openWithLooks(page, 2);
  await openLookbook(page);
  const remove = page.locator('[data-dress-remove]');
  await remove.first().click();
  await expect(page.locator('.dress-wall')).toContainText('Remove?');
  await page.locator('[data-dress-remove-no]').click();
  await expect(remove.first()).toBeFocused();
  // A double tap ends on No, or does nothing at all.
  await remove.first().dblclick();
  await expect(remove).toHaveCount(2);
  await remove.first().click();
  await page.keyboard.press('Escape');
  await expect(remove).toHaveCount(2);

  await remove.first().click();
  const yes = await center(page, '[data-dress-remove-yes]');
  await page.mouse.dblclick(yes.x, yes.y);
  await expect(looksOnWall(page)).toHaveCount(1);
  expect(await getView(page)).toBe('lookbook');
  expect((await savedLooks(page)).map(({ id }) => id)).toEqual([1]);
  await remove.click();
  await page.locator('[data-dress-remove-yes]').click();
  await expect(page.locator('.dress-wall')).toHaveText(
    'No looks yet. Dress someone up and press Done!',
  );
  await page.locator('[data-dress-lookbook-back]').click();
  expect(await getView(page)).toBe('start');
  await expect(page.locator('[data-dress-open-lookbook]')).toBeFocused();
});

test('Dress Up: each player has their own outfit and lookbook', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-dress');
  const look = await getLook(page);
  await saveLook(page);
  await page.locator('[data-dress-exit]').click();

  await page.locator('[data-games-profile]').click();
  await waitForScreen(page, 'players');
  await page.locator('[data-player-new-name]').fill('Wanda');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-games-profile-name]')).toHaveText('Wanda');
  await openCard(page);
  expect(await getView(page)).toBe('start');
  await openLookbook(page);
  await expect(looksOnWall(page)).toHaveCount(0);
  await page.locator('[data-dress-lookbook-back]').click();
  await page.locator('[data-dress-exit]').click();

  await page.locator('[data-games-profile]').click();
  await page.locator('.player-row', { hasText: 'Player 1' }).locator('[data-player-pick]').click();
  await openCard(page);
  expect(await getView(page)).toBe('dressing');
  expect(await getLook(page)).toEqual(look);
  await openLookbook(page);
  await expect(looksOnWall(page)).toHaveCount(1);
});

test('Dress Up: with less motion the card shows at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startDressing(page);
  await wear(page, 'western-dress');
  const after = await page.evaluate((card) => {
    document.querySelector<HTMLElement>('[data-dress-done]')!.click();
    return {
      card: document.querySelectorAll(card).length,
      moving: document.querySelector('[data-dress-doll]')!.getAnimations({ subtree: true }).length,
      confetti: document.querySelectorAll('.dress-confetti i').length,
    };
  }, DONE_CARD);
  expect(after).toEqual({ card: 1, moving: 0, confetti: 0 });
});

test('Dress Up: a look that cannot be saved is celebrated and never lost', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startDressing(page);
  await wear(page, 'western-dress');
  await saveLook(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await wear(page, 'western-shirt');
  const look = await getLook(page);
  await pressDone(page);
  await expect(page.locator(DONE_CARD)).toContainText("This look couldn't be saved.");
  await expect(page.locator(DONE_CARD)).not.toContainText('Saved');
  await expect(page.locator('[data-dress-new]')).toHaveCount(0);
  await expect(page.locator('[data-dress-keep]')).toBeVisible();

  await page.locator(`${DONE_CARD} [data-dress-open-lookbook]`).click();
  await looksOnWall(page).click();
  await page.locator('[data-dress-save]').click();
  await expect(page.locator(ASK_CARD)).toContainText("This look couldn't be saved.");
  await expect(page.locator('[data-dress-back]')).toBeFocused();
  expect(await getLook(page)).toEqual(look);
  await page.locator('[data-dress-back]').click();
  await page.locator('[data-dress-remove]').click();
  await page.locator('[data-dress-remove-yes]').click();
  // It is still there, and so is the question, with a word on why.
  const photo = page.locator('.dress-photo');
  await expect(photo).toContainText('Remove?');
  await expect(photo).toContainText("This look couldn't be removed.");
  await expect(page.locator('[data-dress-remove-yes]')).toBeFocused();
  await page.locator('[data-dress-remove-no]').click();
  await expect(looksOnWall(page)).toHaveCount(1);
  await page.locator('[data-dress-remove]').click();
  await expect(photo).toContainText('Remove?');
  await expect(photo).not.toContainText("couldn't be removed");
  expect(errors).toEqual([]);
});

test('Dress Up: Escape is listened for only while the game is open', async ({ page }) => {
  await page.addInitScript(() => {
    let active = 0;
    const { addEventListener, removeEventListener } = document;
    const count = (type: string, listener: unknown, change: number) => {
      if (type !== 'keydown' || !String(listener).includes('Escape')) return;
      active += change;
      document.documentElement.dataset.escapes = String(active);
    };
    document.addEventListener = function (...args: Parameters<typeof addEventListener>) {
      count(args[0], args[1], 1);
      addEventListener.apply(document, args);
    } as typeof addEventListener;
    document.removeEventListener = function (...args: Parameters<typeof removeEventListener>) {
      if (active > 0) count(args[0], args[1], -1);
      removeEventListener.apply(document, args);
    } as typeof removeEventListener;
  });
  const escapes = () => page.evaluate(() => document.documentElement.dataset.escapes ?? '0');
  await page.goto('/');
  await waitForScreen(page, 'games');
  expect(await escapes()).toBe('0');
  await openCard(page);
  expect(await escapes()).toBe('1');
  await page.locator('[data-dress-exit]').click();
  await waitForScreen(page, 'games');
  expect(await escapes()).toBe('0');
});

test('Dress Up: confetti stops when less motion is asked for meanwhile', async ({ page }) => {
  await startDressing(page);
  await wear(page, 'western-shirt');
  await page.locator('[data-dress-done]').click();
  const bit = page.locator('.dress-confetti i').first();
  await expect(bit).toHaveCSS('animation-name', 'dress-fall');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(bit).toHaveCSS('animation-name', 'none');
  await expect(bit).toHaveCSS('opacity', '0');
});

/** Buttons on the wall, which may scroll, that are too small, off to the side or touching. */
async function badLookbookButtons(page: Page) {
  return page.locator('.dress-wall button').evaluateAll((buttons) => {
    const boxes = buttons.map((button) => button.getBoundingClientRect());
    return buttons.flatMap((button, i) => {
      const { left, right, top, bottom } = boxes[i];
      const clear = boxes.every(
        (box, j) =>
          i === j ||
          box.left >= right ||
          box.right <= left ||
          box.top >= bottom ||
          box.bottom <= top,
      );
      const { offsetWidth, offsetHeight } = button as HTMLElement;
      if (offsetWidth >= 44 && offsetHeight >= 44 && left >= 0 && right <= innerWidth && clear) {
        return [];
      }
      return [`${button.ariaLabel ?? button.textContent} ${offsetWidth}x${offsetHeight}`];
    });
  });
}

for (const size of SIZES) {
  const at = `${size.width}x${size.height}`;

  test(`Dress Up: the lookbook button keeps clear of the person at ${at}`, async ({ page }) => {
    await page.setViewportSize(size);
    await startDressing(page);
    const western = ['western-jacket', 'western-sneakers'];
    for (const [id, group, ...pieces] of [
      ['girl', 'western', 'western-sun-hat', ...western],
      ['boy', 'western', 'western-cap', ...western],
      ['girl', 'indian', 'south-indian-pattu-pavadai', 'south-indian-jasmine'],
      ['girl', 'indian', 'south-indian-silk-saree', 'south-indian-necklace'],
      ['boy', 'indian', 'south-indian-jubba', 'south-indian-mundu', 'south-indian-angavastram'],
      ['girl', 'east-asian', 'japanese-kimono', 'japanese-haori', 'japanese-hair-flower'],
      ['boy', 'east-asian', 'japanese-hakama-outfit', 'japanese-haori', 'japanese-geta'],
    ]) {
      await person(page, id).click();
      await page.locator(`[data-dress-group="${group}"]`).click();
      for (const piece of pieces) await wear(page, piece);
      const covered = await page.locator('[data-dress-doll] > g').evaluateAll((parts) => {
        const button = document
          .querySelector('.dress-stage [data-dress-open-lookbook]')!
          .getBoundingClientRect();
        return parts.filter((part) => {
          const box = part.getBoundingClientRect();
          return (
            box.left < button.right &&
            box.right > button.left &&
            box.top < button.bottom &&
            box.bottom > button.top
          );
        }).length;
      });
      expect(covered).toBe(0);
    }
  });

  for (const count of [2, 48]) {
    test(`Dress Up: the cards fit ${at} with ${count} looks saved`, async ({ page }) => {
      await page.setViewportSize(size);
      await openWithLooks(page, count);
      await page.locator('[data-dress-wardrobe="western"]').click();
      await wear(page, 'western-dress');
      const problems = (card: string) =>
        page.locator(card).evaluate((el) => {
          const inside = (box: DOMRect) =>
            box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
          const slot = el.parentElement!;
          return [
            ...(inside(el.getBoundingClientRect()) ? [] : ['card off the screen']),
            ...(slot.scrollHeight > slot.clientHeight ? ['card scrolls'] : []),
            ...(el.ariaModal === 'true' ? [] : ['card is not modal']),
            ...[...el.querySelectorAll('button')]
              .filter((button) => button.offsetHeight < 44 || button.offsetWidth < 44)
              .map((button) => button.textContent),
          ];
        });
      await pressDone(page);
      expect(await problems(DONE_CARD)).toEqual([]);
      await expect(page.locator(`${DONE_CARD} button`)).toHaveCount(count === 48 ? 2 : 3);
      await expectNoOverflow(page);
      await page.locator('[data-dress-keep]').click();
      // Something unsaved, whether or not the dress was.
      await wear(page, 'western-shirt');
      await openLookbook(page);
      await looksOnWall(page).last().click();
      await expect(page.locator(ASK_CARD)).toBeVisible();
      expect(await problems(ASK_CARD)).toEqual([]);
      await expect(page.locator(`${ASK_CARD} button`)).toHaveCount(count === 48 ? 2 : 3);
      await expectNoOverflow(page);
    });
  }

  for (const count of [1, 7, 48]) {
    test(`Dress Up: a lookbook of ${count} fits ${at}`, async ({ page }) => {
      await page.setViewportSize(size);
      await openWithLooks(page, count);
      await openLookbook(page);
      await expectNoOverflow(page);
      expect(await badLookbookButtons(page)).toEqual([]);
      const room = await page.locator('.dress-lookbook-header').evaluate((header) => {
        const [back, title] = [...header.children].map((el) => el.getBoundingClientRect());
        return title.left - back.right;
      });
      expect(room).toBeGreaterThanOrEqual(12);
      const wall = page.locator('.dress-wall');
      expect(await wall.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
      if (count === 1) {
        // The one picture hangs there whole.
        expect(await wall.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
      }
      await page.locator('[data-dress-remove]').last().click();
      await expect(page.locator('[data-dress-remove-no]')).toBeInViewport();
      expect(await badLookbookButtons(page)).toEqual([]);
    });
  }
}
