import { expect, test, type Page } from '@playwright/test';
import { waitForScreen } from './helpers';

type EggKind = 'brown' | 'golden' | 'rotten';

/** Each hen's x across the yard, as in src/hen/logic.ts. */
const HEN_XS = [0.125, 0.375, 0.625, 0.875] as const;

async function getView(page: Page) {
  return page.evaluate(() => window.__henCatch?.getView());
}

async function getState(page: Page) {
  return page.evaluate(() => window.__henCatch!.getState());
}

async function advance(page: Page, ms: number) {
  await page.evaluate((step) => window.__henCatch!.advance(step), ms);
}

/** Opens Hen Catch from the board on its menu. */
async function openMenu(page: Page) {
  await page.goto('/');
  await waitForScreen(page, 'games');
  await page.locator('[data-game-id="hen-catch"]').click();
  await waitForScreen(page, 'game-app');
  expect(await getView(page)).toBe('menu');
}

/** Opens Hen Catch from the board and starts a round; the hens drop eggs on their own. */
async function startLiveRound(page: Page) {
  await openMenu(page);
  await page.locator('[data-hen-play]').click();
  expect(await getView(page)).toBe('playing');
}

/** Opens Hen Catch from the board, starts a round and quiets the hens. */
async function startRound(page: Page) {
  await startLiveRound(page);
  await page.evaluate(() => window.__henCatch!.quiet());
}

/**
 * Moves the basket under `hen`, drops an egg just above the rim there and lets it land, all in
 * one `page.evaluate` so the real frame loop can't step in between. Returns the state after.
 */
async function catchEgg(page: Page, kind: EggKind, hen: number) {
  return page.evaluate(
    ([k, h, x]) => {
      const hens = window.__henCatch!;
      hens.moveBasket(x);
      hens.drop(k, h, 0.99);
      hens.advance(100);
      return hens.getState();
    },
    [kind, hen, HEN_XS[hen]] as const,
  );
}

test('Hen Catch: new card invites, a round scores, finishes gently and updates the card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForScreen(page, 'games');

  const card = page.locator('[data-game-id="hen-catch"]');
  await expect(card).toHaveClass(/is-new/);
  await expect(card.locator('.game-card-play')).toHaveText('PLAY NOW ▶');
  await expect(card.locator('.game-card-stat')).toHaveCount(0);

  await card.click();
  await waitForScreen(page, 'game-app');
  await expect(page.locator('#hen-screen')).toBeVisible();
  expect(await getView(page)).toBe('menu');
  await page.locator('[data-hen-play]').click();
  expect(await getView(page)).toBe('playing');
  await expect(page.locator('[data-hen-stage]')).toBeFocused();
  await page.evaluate(() => window.__henCatch!.quiet());

  expect((await catchEgg(page, 'brown', 1)).score).toBe(1);
  expect((await catchEgg(page, 'golden', 2)).score).toBe(6);
  expect((await catchEgg(page, 'rotten', 3)).score).toBe(5);
  await expect(page.locator('[data-hen-score]')).toHaveText('5');

  // An egg that lands well away from the basket just splats: no score change, round goes on.
  const missed = await page.evaluate(() => {
    const hens = window.__henCatch!;
    hens.moveBasket(0.87);
    hens.drop('brown', 0, 0.99);
    hens.advance(100);
    return hens.getState();
  });
  expect(missed.score).toBe(5);
  expect(missed.done).toBe(false);
  expect(await getView(page)).toBe('playing');

  await advance(page, 60_000);
  expect(await getView(page)).toBe('done');
  const overlay = page.locator('.hen-overlay-done');
  await expect(overlay).toBeVisible();
  await expect(page.locator('[data-hen-done-score]')).toHaveText('5');
  await expect(page.locator('[data-hen-done-caught]')).toHaveText('2');
  await expect(page.locator('[data-hen-done-best]')).toHaveText('5');
  await expect(page.locator('[data-hen-new-best]')).toBeVisible();
  await expect(overlay).not.toHaveText(/game over/i);

  // Click auto-waits for the finish buttons to take input after their short grace.
  await page.locator('[data-hen-games]').click();
  await waitForScreen(page, 'games');
  await expect(card).not.toHaveClass(/is-new/);
  const stats = card.locator('.game-card-stat');
  await expect(stats.nth(0)).toContainText('Best score');
  await expect(stats.nth(0)).toContainText('5');
  await expect(stats.nth(1)).toContainText('Rounds played');
  await expect(stats.nth(1)).toContainText('1');
  await expect(stats.nth(2)).toContainText('Eggs caught');
  await expect(stats.nth(2)).toContainText('2');
});

test('Hen Catch: the mouse still maps onto the yard after a width-only resize', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startRound(page);
  const canvas = page.locator('[data-hen-canvas]');

  for (const width of [1600, 1000]) {
    // The yard is capped and centred, so this moves it sideways without changing its size.
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
    const box = (await canvas.boundingBox())!;
    const y = box.y + box.height * 0.5;
    for (const at of [0.3, 0.7]) {
      await page.mouse.move(box.x + box.width * at, y);
      expect((await getState(page)).targetX!, `${width} px wide, ${at} across`).toBeCloseTo(at, 2);
    }
  }
});

async function getLayout(page: Page) {
  return page.evaluate(() => window.__henCatch!.getLayout());
}

/** Waits one animation frame, so a viewport change has been laid out and observed. */
async function nextFrame(page: Page) {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
}

/** The document never scrolls: its scroll size stays within the viewport. */
async function expectNoPageScroll(page: Page) {
  const size = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
  }));
  expect(size.scrollHeight).toBeLessThanOrEqual(size.innerHeight);
  expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth);
}

/** An element fits its own box: it has nothing to scroll. */
async function expectNoInnerScroll(page: Page, selector: string) {
  const size = await page
    .locator(selector)
    .evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }));
  expect(size.scroll, `${selector} does not scroll`).toBeLessThanOrEqual(size.client);
}

/**
 * Dispatches a pointer event on the yard's canvas at page x `clientX` (it bubbles to the stage).
 * `y` defaults to the middle of the yard.
 */
async function pointer(
  page: Page,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  init: {
    clientX: number;
    clientY?: number;
    pointerType: string;
    button?: number;
    buttons?: number;
  },
) {
  await page.evaluate(
    ([t, i]) => {
      const canvas = document.querySelector('[data-hen-canvas]')!;
      const box = canvas.getBoundingClientRect();
      canvas.dispatchEvent(
        new PointerEvent(t, {
          bubbles: true,
          cancelable: true,
          pointerId: i.pointerType === 'mouse' ? 1 : 7,
          clientY: box.y + box.height / 2,
          ...i,
        }),
      );
    },
    [type, init] as const,
  );
}

test('Hen Catch: hens drop on their own, at an easy pace', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startLiveRound(page);

  // Sample every frame for 5 s inside the page, so no frame between polls is missed.
  const seen = await page.evaluate(
    () =>
      new Promise<{ firstCluck: number; firstEgg: number; most: number }>((done) => {
        const start = performance.now();
        const seen = { firstCluck: -1, firstEgg: -1, most: 0 };
        const sample = (now: number) => {
          const { eggs, clucks } = window.__henCatch!.getState();
          const at = now - start;
          if (clucks.length > 0 && seen.firstCluck < 0) seen.firstCluck = at;
          if (eggs.length > 0 && seen.firstEgg < 0) seen.firstEgg = at;
          seen.most = Math.max(seen.most, eggs.length + clucks.length);
          if (at < 5_000) requestAnimationFrame(sample);
          else done(seen);
        };
        requestAnimationFrame(sample);
      }),
  );
  expect(seen.firstCluck, 'a hen clucks').toBeGreaterThanOrEqual(0);
  expect(seen.firstCluck).toBeLessThan(3_000);
  expect(seen.firstEgg, 'an egg falls').toBeGreaterThan(seen.firstCluck);
  expect(seen.firstEgg - seen.firstCluck).toBeLessThan(3_000);
  expect(seen.most).toBeLessThanOrEqual(2);
});

test('Hen Catch: pause holds the round, and leaving mid-round saves nothing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);
  const stage = page.locator('[data-hen-stage]');
  const resume = page.locator('[data-hen-resume]');

  /** While paused: RESUME has focus and the round stands still. */
  async function expectHeld() {
    expect(await getView(page)).toBe('paused');
    await expect(resume).toBeFocused();
    const before = await getState(page);
    await advance(page, 5_000);
    expect(await getState(page)).toEqual(before);
    await page.waitForTimeout(300);
    expect((await getState(page)).elapsedMs).toBe(before.elapsedMs);
  }

  // The pause button: RESUME hands focus back to the pause button the player used.
  await page.locator('[data-hen-pause]').click();
  await expectHeld();
  await resume.click();
  expect(await getView(page)).toBe('playing');
  await expect(page.locator('[data-hen-pause]')).toBeFocused();

  // Escape and P from the yard: resuming hands focus back to the yard.
  await stage.focus();
  for (const key of ['Escape', 'p']) {
    await page.keyboard.press(key);
    await expectHeld();
    await page.keyboard.press(key);
    expect(await getView(page), `${key} resumes`).toBe('playing');
    await expect(stage).toBeFocused();
  }

  // Leaving the window pauses.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect(await getView(page)).toBe('paused');
  await expect(resume).toBeFocused();
  await resume.click();

  // A catch first, so a wrongly saved round would show up as a best above 0.
  expect((await catchEgg(page, 'brown', 1)).score).toBe(1);
  await page.locator('[data-hen-pause]').click();
  await page.locator('[data-hen-menu]').click();
  expect(await getView(page)).toBe('menu');
  // Focus does not stay on the now-hidden MENU button.
  await expect(page.locator('[data-hen-play]')).toBeFocused();
  await expect(page.locator('[data-hen-menu-best]')).toHaveText('0');
  await page.locator('[data-hen-exit]').click();
  await waitForScreen(page, 'games');
  const card = page.locator('[data-game-id="hen-catch"]');
  await expect(card).toHaveClass(/is-new/);

  await card.click();
  await waitForScreen(page, 'game-app');
  expect(await getView(page)).toBe('menu');
  await expect(page.locator('[data-hen-menu-best]')).toHaveText('0');
  const fresh = await getState(page);
  expect(fresh.score).toBe(0);
  expect(fresh.elapsedMs).toBe(0);
});

test('Hen Catch: fits a small phone without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openMenu(page);
  await expectNoInnerScroll(page, '.hen-menu');
  await page.locator('[data-hen-play]').click();
  await page.evaluate(() => window.__henCatch!.quiet());

  const { yard, basketWidth, eggHeight } = await getLayout(page);
  expect(yard.x).toBeGreaterThanOrEqual(0);
  expect(yard.y).toBeGreaterThanOrEqual(0);
  expect(yard.x + yard.width).toBeLessThanOrEqual(320);
  expect(yard.y + yard.height).toBeLessThanOrEqual(568);
  expect(yard.height).toBeGreaterThanOrEqual(300);
  expect(basketWidth).toBeGreaterThanOrEqual(64);
  expect(eggHeight).toBeGreaterThanOrEqual(20);
  await expectNoPageScroll(page);

  const playText = await page.locator('.hen-play').innerText();
  expect(playText).not.toMatch(/\d+:\d+/);
  expect(playText).not.toMatch(/\d+\s*(s|sec|secs|seconds)\b/i);
});

for (const viewport of [
  { width: 844, height: 390 },
  { width: 568, height: 320 },
]) {
  test(`Hen Catch: a phone on its side keeps the yard tall and the basket big (${viewport.width}×${viewport.height})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openMenu(page);
    await expectNoInnerScroll(page, '.hen-menu');
    await page.locator('[data-hen-play]').click();
    await page.evaluate(() => window.__henCatch!.quiet());
    await expectNoPageScroll(page);

    const sky = (await page.locator('#hen-screen .timed-sky').boundingBox())!;
    const { yard, basketWidth } = await getLayout(page);
    expect(sky.x + sky.width).toBeLessThanOrEqual(yard.x);
    expect(yard.height).toBeGreaterThanOrEqual(viewport.height * 0.65);
    expect(basketWidth).toBeGreaterThanOrEqual(100);

    await advance(page, 60_000);
    expect(await getView(page)).toBe('done');
    await expect(page.locator('.hen-overlay-done')).toBeVisible();
    await expectNoInnerScroll(page, '.hen-overlay-done');
    await expectNoPageScroll(page);
  });
}

test('Hen Catch: ten eggs earn daylight, three rotten ones give some back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);

  // All ten in one evaluate, so the float is still up when we look for it.
  const bonus = await page.evaluate((x) => {
    const hens = window.__henCatch!;
    for (let i = 0; i < 10; i += 1) {
      hens.moveBasket(x);
      hens.drop('brown', 1, 0.99);
      hens.advance(100);
    }
    return {
      pop: document.querySelector('#hen-screen .timed-pop')?.textContent,
      state: hens.getState(),
    };
  }, HEN_XS[1]);
  expect(bonus.pop).toBe('+5s ☀︎');
  expect(bonus.state.roundMs).toBe(65_000);
  expect(bonus.state.caught).toBe(10);
  expect(bonus.state.score).toBe(10);

  await catchEgg(page, 'rotten', 1);
  await catchEgg(page, 'rotten', 1);
  const cut = await catchEgg(page, 'rotten', 1);
  expect(cut.roundMs).toBe(60_000);
  expect(cut.rottenCaught).toBe(3);
  expect(cut.score).toBe(7);
  expect(await getView(page)).toBe('playing');

  await advance(page, 57_000);
  expect(await getView(page)).toBe('playing');
  for (let i = 0; i < 3; i += 1) await catchEgg(page, 'rotten', 1);
  expect(await getView(page)).toBe('done');
  const end = await getState(page);
  expect(end.done).toBe(true);
  expect(end.roundMs).toBe(end.elapsedMs);
  const overlay = page.locator('.hen-overlay-done');
  await expect(overlay).toBeVisible();
  await expect(page.locator('#hen-done-title')).toHaveText('LOVELY CATCHING!');
  await expect(page.locator('[data-hen-done-score]')).toHaveText('4');
  await expect(page.locator('[data-hen-done-caught]')).toHaveText('10');
  await expect(overlay).not.toHaveText(/game over/i);
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  const size = `${viewport.width}×${viewport.height}`;

  test.describe(`Hen Catch finish grace at ${size}`, () => {
    test.use({ viewport, hasTouch: true });

    /** Where the basket sits in the yard, in page coordinates. */
    async function basketPlace(page: Page) {
      const { yard } = await getLayout(page);
      const { basketX } = await getState(page);
      return { x: yard.x + yard.width * basketX, y: yard.y + yard.height * 0.9 };
    }

    /**
     * Right after the finish: taps and clicks the centres of PLAY AGAIN and BACK TO GAMES by
     * coordinate, the way a tap meant for the yard would land. None of them may take.
     */
    async function pressFinishButtons(page: Page) {
      const centres: { selector: string; x: number; y: number }[] = [];
      for (const selector of ['[data-hen-again]', '[data-hen-games]']) {
        const box = (await page.locator(selector).boundingBox())!;
        centres.push({ selector, x: box.x + box.width / 2, y: box.y + box.height / 2 });
      }
      for (const { selector, x, y } of centres) {
        await page.touchscreen.tap(x, y);
        expect(await getView(page), `tap on ${selector}`).toBe('done');
        await page.mouse.click(x, y);
        expect(await getView(page), `click on ${selector}`).toBe('done');
      }
      // A click that reaches the buttons anyway (CSS lets pointers fall through while settling,
      // so this pins the handlers' own guard).
      for (const { selector } of centres) {
        await page.locator(selector).dispatchEvent('click');
        expect(await getView(page), `click event on ${selector}`).toBe('done');
      }
      expect(await page.evaluate(() => window.__mazeAndRabbits?.getScreen?.())).toBe('game-app');
      // Still settling: every press above landed inside the grace.
      await expect(page.locator('.hen-overlay-done')).toHaveClass(/is-settling/, { timeout: 0 });
    }

    test('a tap right after time runs out stays on the finish screen', async ({ page }) => {
      await startRound(page);
      const at = await basketPlace(page);
      await advance(page, 60_000);
      expect(await getView(page)).toBe('done');
      await pressFinishButtons(page);
      await page.touchscreen.tap(at.x, at.y);
      expect(await getView(page)).toBe('done');
      await page.mouse.click(at.x, at.y);
      expect(await getView(page)).toBe('done');

      // After the grace PLAY AGAIN has focus and works.
      const again = page.locator('[data-hen-again]');
      await expect(again).toBeFocused();
      await expect(page.locator('.hen-overlay-done')).not.toHaveClass(/is-settling/);
      await again.tap();
      expect(await getView(page)).toBe('playing');
    });

    test('a tap right after a rotten-egg penalty ends the round stays on the finish screen', async ({
      page,
    }) => {
      await startRound(page);
      await advance(page, 57_000);
      for (let i = 0; i < 3; i += 1) await catchEgg(page, 'rotten', 1);
      expect(await getView(page)).toBe('done');
      await pressFinishButtons(page);

      // After the grace PLAY AGAIN has focus and works.
      const again = page.locator('[data-hen-again]');
      await expect(again).toBeFocused();
      await expect(page.locator('.hen-overlay-done')).not.toHaveClass(/is-settling/);
      expect(await getView(page)).toBe('done');
      await again.tap();
      expect(await getView(page)).toBe('playing');
    });

    test('a finger down when the round ends, lifted over PLAY AGAIN, stays on the finish screen', async ({
      page,
    }) => {
      await startRound(page);
      const at = await basketPlace(page);
      // A real touch, so the browser decides whether its lift is a tap.
      const cdp = await page.context().newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
        });
      await touch('touchStart', at.x, at.y);
      expect((await getState(page)).targetX).not.toBeNull();
      await advance(page, 60_000);
      expect(await getView(page)).toBe('done');

      const again = page.locator('[data-hen-again]');
      const box = (await again.boundingBox())!;
      const over = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await touch('touchMove', (at.x + over.x) / 2, (at.y + over.y) / 2);
      await expect(again).toBeFocused();
      await touch('touchMove', over.x, over.y);
      await touch('touchEnd', over.x, over.y);
      await nextFrame(page);
      expect(await getView(page)).toBe('done');
      await cdp.detach();
    });
  });
}

test('Hen Catch: Enter right after the finish, or held, does not replay', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);
  const stage = page.locator('[data-hen-stage]');
  await expect(stage).toBeFocused();

  // Enter during the grace, from the yard and from the page itself, is ignored.
  await advance(page, 60_000);
  expect(await getView(page)).toBe('done');
  await page.keyboard.press('Enter');
  expect(await getView(page)).toBe('done');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Enter');
  expect(await getView(page)).toBe('done');

  // A held Enter (key repeat) still does nothing once PLAY AGAIN has focus.
  const again = page.locator('[data-hen-again]');
  await page.keyboard.down('Enter');
  await expect(again).toBeFocused();
  await page.keyboard.down('Enter');
  expect(await getView(page)).toBe('done');
  await page.keyboard.up('Enter');

  // A fresh Enter replays, and the yard takes the keys.
  await page.keyboard.press('Enter');
  expect(await getView(page)).toBe('playing');
  await expect(stage).toBeFocused();
});

test('Hen Catch: the basket glides to taps, follows the mouse and obeys the keys', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);
  const { yard } = await getLayout(page);
  const right = yard.x + yard.width;

  // A tap at the yard's right edge: the basket glides there, it does not jump.
  const glide = await page.evaluate((x) => {
    const hens = window.__henCatch!;
    const canvas = document.querySelector('[data-hen-canvas]')!;
    const box = canvas.getBoundingClientRect();
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerId: 7,
        pointerType: 'touch',
        clientX: x,
        clientY: box.y + box.height / 2,
      }),
    );
    const target = hens.getState().targetX;
    hens.advance(100);
    return { target, basketX: hens.getState().basketX };
  }, right);
  expect(glide.target!).toBeCloseTo(0.87, 5);
  expect(glide.basketX).toBeGreaterThan(0.5);
  expect(glide.basketX).toBeLessThan(0.87);
  await advance(page, 1_000);
  expect((await getState(page)).basketX).toBeCloseTo(0.87, 5);
  await pointer(page, 'pointerup', { clientX: right, pointerType: 'touch' });

  // A right-button mouse press is ignored; a plain mouse move steers.
  const at = yard.x + yard.width * 0.3;
  await pointer(page, 'pointerdown', { clientX: at, pointerType: 'mouse', button: 2, buttons: 2 });
  expect((await getState(page)).targetX!).toBeCloseTo(0.87, 5);
  await pointer(page, 'pointermove', { clientX: at, pointerType: 'mouse', button: -1 });
  expect((await getState(page)).targetX!).toBeCloseTo(0.3, 2);
  await advance(page, 1_000);

  /** basketX before and after advancing `ms`, in one evaluate so frames can't step in. */
  const slide = (ms: number) =>
    page.evaluate((step) => {
      const hens = window.__henCatch!;
      const before = hens.getState().basketX;
      hens.advance(step);
      return { before, after: hens.getState().basketX };
    }, ms);

  await page.keyboard.down('ArrowLeft');
  const left = await slide(300);
  expect(left.after).toBeLessThan(left.before);
  await page.keyboard.up('ArrowLeft');
  const stopped = await slide(300);
  expect(stopped.after).toBeCloseTo(stopped.before, 5);

  await page.keyboard.down('KeyD');
  const rightward = await slide(300);
  expect(rightward.after).toBeGreaterThan(rightward.before);
  await page.keyboard.up('KeyD');

  const before = await getState(page);
  await page.keyboard.press('Space');
  const after = await getState(page);
  expect(await getView(page)).toBe('playing');
  expect(after.basketX).toBeCloseTo(before.basketX, 5);
  expect(after.targetX).toBe(before.targetX);
  expect(after.score).toBe(before.score);
});

test('Hen Catch: a key held into a pause does not stick', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.press('Escape');
  expect(await getView(page)).toBe('paused');
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('Escape');
  expect(await getView(page)).toBe('playing');

  const resumed = await getState(page);
  await advance(page, 500);
  expect((await getState(page)).basketX).toBeCloseTo(resumed.basketX, 5);
});

test('Hen Catch: survives a rotation mid-round', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);
  const before = await page.evaluate(() => {
    const hens = window.__henCatch!;
    hens.drop('brown', 2, 0.3);
    hens.moveBasket(0.375);
    return hens.getState();
  });

  await page.setViewportSize({ width: 844, height: 390 });
  await nextFrame(page);
  const after = await getState(page);
  // The egg keeps its place in yard terms: it has only fallen by the time that passed.
  expect(after.eggs).toHaveLength(1);
  const fell = (after.elapsedMs - before.elapsedMs) / 2_200;
  expect(after.eggs[0].y).toBeCloseTo(0.3 + fell, 2);
  expect(after.basketX).toBeCloseTo(0.375, 5);
  await expectNoPageScroll(page);

  const box = (await page.locator('[data-hen-canvas]').boundingBox())!;
  // An interior point too: the right edge clamps to 0.87 even with a stale box.
  await pointer(page, 'pointerdown', { clientX: box.x + box.width * 0.3, pointerType: 'touch' });
  expect((await getState(page)).targetX!).toBeCloseTo(0.3, 2);
  await pointer(page, 'pointerup', { clientX: box.x + box.width * 0.3, pointerType: 'touch' });
  await pointer(page, 'pointerdown', { clientX: box.x + box.width, pointerType: 'touch' });
  expect((await getState(page)).targetX!).toBeCloseTo(0.87, 5);
});

test('Hen Catch: plays calmly with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);

  expect((await catchEgg(page, 'brown', 1)).score).toBe(1);
  for (let i = 0; i < 9; i += 1) await catchEgg(page, 'brown', 2);
  const state = await getState(page);
  expect(state.caught).toBe(10);
  expect(state.roundMs).toBe(65_000);

  await advance(page, 70_000);
  expect(await getView(page)).toBe('done');
  await expect(page.locator('[data-hen-again]')).toBeFocused();
  await expect(page.locator('.hen-overlay-done')).not.toHaveClass(/is-settling/);
});
