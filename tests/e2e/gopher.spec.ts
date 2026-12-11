import { expect, test, type Page } from '@playwright/test';
import { waitForScreen } from './helpers';

type CritterKind = 'gopher' | 'hat' | 'rabbit';

/**
 * Pops a critter into `hole` and taps it, all in one `page.evaluate` so the real frame loop
 * can't duck it in between. Returns the round state right after the tap.
 */
async function bonk(page: Page, kind: CritterKind, hole: number) {
  return page.evaluate(
    ([k, h]) => {
      const whack = window.__gopherWhack!;
      whack.spawn(k, h);
      document
        .querySelector(`[data-whack-hole="${h}"]`)!
        .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      return whack.getState();
    },
    [kind, hole] as const,
  );
}

async function getView(page: Page) {
  return page.evaluate(() => window.__gopherWhack?.getView());
}

async function getState(page: Page) {
  return page.evaluate(() => window.__gopherWhack!.getState());
}

async function advance(page: Page, ms: number) {
  await page.evaluate((step) => window.__gopherWhack!.advance(step), ms);
}

/** Opens Gopher Whack from the board and starts a round. */
async function startRound(page: Page) {
  await page.goto('/');
  await waitForScreen(page, 'games');
  await page.locator('[data-game-id="gopher-whack"]').click();
  await waitForScreen(page, 'game-app');
  await page.locator('[data-whack-play]').click();
  expect(await getView(page)).toBe('playing');
}

/** Centre of a hole in page coordinates, read while the garden is showing. */
async function holeCentre(page: Page, hole: number) {
  const box = await page.locator(`[data-whack-hole="${hole}"]`).boundingBox();
  expect(box, `hole ${hole} is laid out`).not.toBeNull();
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
}

test('Gopher Whack: new card invites, a round scores, finishes gently and updates the card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForScreen(page, 'games');

  const card = page.locator('[data-game-id="gopher-whack"]');
  await expect(card).toHaveClass(/is-new/);
  await expect(card.locator('.game-card-play')).toHaveText('PLAY NOW ▶');
  await expect(card.locator('.game-card-stat')).toHaveCount(0);

  await card.click();
  await waitForScreen(page, 'game-app');
  await expect(page.locator('#gopher-screen')).toBeVisible();
  expect(await getView(page)).toBe('menu');
  await page.locator('[data-whack-play]').click();
  expect(await getView(page)).toBe('playing');

  await bonk(page, 'gopher', 0);
  await bonk(page, 'gopher', 4);
  expect((await bonk(page, 'gopher', 8)).score).toBe(4);
  expect((await bonk(page, 'hat', 2)).score).toBe(7);

  // Tap a rabbit, then tap its now-empty hole again: only the first tap counts.
  const rabbit = await page.evaluate(() => {
    const whack = window.__gopherWhack!;
    const hole = document.querySelector('[data-whack-hole="6"]')!;
    const down = () =>
      hole.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    whack.spawn('rabbit', 6);
    down();
    const afterFirst = whack.getState().score;
    down();
    return { afterFirst, after: whack.getState() };
  });
  expect(rabbit.afterFirst).toBe(6);
  expect(rabbit.after.score).toBe(6);
  expect(rabbit.after.bonked).toBe(4);
  await expect(page.locator('[data-whack-score]')).toHaveText('6');

  await advance(page, 60_000);
  expect(await getView(page)).toBe('done');
  const overlay = page.locator('.whack-overlay-done');
  await expect(page.locator('[data-whack-done-score]')).toHaveText('6');
  await expect(page.locator('[data-whack-done-bonked]')).toHaveText('4');
  await expect(page.locator('[data-whack-done-best]')).toHaveText('6');
  await expect(page.locator('[data-whack-new-best]')).toBeVisible();
  await expect(overlay).toBeVisible();
  await expect(overlay).not.toHaveText(/game over/i);

  // Click auto-waits for the finish buttons to take input after their short grace.
  await page.locator('[data-whack-again]').click();
  expect(await getView(page)).toBe('playing');
  await expect(page.locator('[data-whack-hole="0"]')).toBeFocused();
  await expect(page.locator('[data-whack-score]')).toHaveText('0');
  await advance(page, 60_000);
  expect(await getView(page)).toBe('done');
  await expect(page.locator('[data-whack-done-score]')).toHaveText('0');
  await expect(page.locator('[data-whack-new-best]')).toBeHidden();
  await expect(page.locator('[data-whack-done-best]')).toHaveText('6');

  await page.locator('[data-whack-games]').click();
  await waitForScreen(page, 'games');
  await expect(card).not.toHaveClass(/is-new/);
  const stats = card.locator('.game-card-stat');
  await expect(stats.first()).toContainText('6');
  await expect(stats.nth(1)).toContainText('2');
  await expect(stats.nth(2)).toContainText('4');
  await expect(card.locator('.game-card-play')).toHaveText('PLAY');
});

test('Gopher Whack: pause holds the round, and leaving mid-round saves nothing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForScreen(page, 'games');
  const card = page.locator('[data-game-id="gopher-whack"]');
  await card.click();
  await waitForScreen(page, 'game-app');
  await page.locator('[data-whack-play]').click();
  expect(await getView(page)).toBe('playing');

  await advance(page, 5_000);
  await page.keyboard.press('Escape');
  expect(await getView(page)).toBe('paused');
  const pausedAt = (await getState(page)).elapsedMs;
  await page.waitForTimeout(400);
  expect((await getState(page)).elapsedMs).toBe(pausedAt);
  const scoreBefore = (await getState(page)).score;
  expect((await bonk(page, 'gopher', 4)).score).toBe(scoreBefore);

  await page.keyboard.press('Escape');
  expect(await getView(page)).toBe('playing');
  await page.waitForTimeout(300);
  const grown = (await getState(page)).elapsedMs - pausedAt;
  expect(grown).toBeGreaterThan(0);
  expect(grown).toBeLessThan(2_000);

  // A bonk first, so a wrongly saved round would show up as a best above 0.
  expect((await bonk(page, 'gopher', 4)).score).toBeGreaterThan(0);
  await page.locator('[data-whack-pause]').click();
  expect(await getView(page)).toBe('paused');
  await page.locator('[data-whack-menu]').click();
  expect(await getView(page)).toBe('menu');
  await expect(page.locator('[data-whack-menu-best]')).toHaveText('0');
  await page.locator('[data-whack-exit]').click();
  await waitForScreen(page, 'games');
  await expect(card).toHaveClass(/is-new/);
});

test('Gopher Whack: fits a small phone without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await waitForScreen(page, 'games');
  await page.locator('[data-game-id="gopher-whack"]').click();
  await waitForScreen(page, 'game-app');
  await page.locator('[data-whack-play]').click();
  expect(await getView(page)).toBe('playing');

  const holes = page.locator('[data-whack-hole]');
  await expect(holes).toHaveCount(9);
  for (let i = 0; i < 9; i += 1) {
    const box = await holes.nth(i).boundingBox();
    expect(box, `hole ${i} is laid out`).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(56);
    expect(box!.height).toBeGreaterThanOrEqual(56);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
    expect(box!.y + box!.height).toBeLessThanOrEqual(568);
  }

  const size = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
  }));
  expect(size.scrollHeight).toBeLessThanOrEqual(size.innerHeight);
  expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth);

  const playText = await page.locator('.whack-play').innerText();
  expect(playText).not.toMatch(/\d+:\d+/);
  expect(playText).not.toMatch(/\d+\s*(s|sec|secs|seconds)\b/i);
});

test('Gopher Whack: ten gophers earn daylight, three rabbits give some back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForScreen(page, 'games');
  await page.locator('[data-game-id="gopher-whack"]').click();
  await waitForScreen(page, 'game-app');
  await page.locator('[data-whack-play]').click();
  expect(await getView(page)).toBe('playing');

  // All ten in one evaluate, so the float is still up when we look for it.
  const bonus = await page.evaluate(() => {
    const whack = window.__gopherWhack!;
    const hole = document.querySelector('[data-whack-hole="4"]')!;
    for (let i = 0; i < 10; i += 1) {
      whack.spawn('gopher', 4);
      hole.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    }
    return {
      pop: document.querySelector('#gopher-screen .timed-pop')?.textContent,
      state: whack.getState(),
    };
  });
  expect(bonus.pop).toBe('+5s ☀︎');
  expect(bonus.state.roundMs).toBe(65_000);
  expect(bonus.state.bonked).toBe(10);
  expect(bonus.state.score).toBe(13);

  await bonk(page, 'rabbit', 4);
  await bonk(page, 'rabbit', 4);
  const state = await bonk(page, 'rabbit', 4);
  expect(state.roundMs).toBe(60_000);
  expect(state.rabbitTaps).toBe(3);
  expect(state.score).toBe(10);
  expect(await getView(page)).toBe('playing');

  await advance(page, 57_000);
  expect(await getView(page)).toBe('playing');
  const later = await getState(page);
  expect(later.elapsedMs).toBeGreaterThanOrEqual(57_000);
  expect(later.elapsedMs).toBeLessThan(60_000);

  for (let i = 0; i < 3; i += 1) await bonk(page, 'rabbit', 4);
  expect(await getView(page)).toBe('done');
  const end = await getState(page);
  expect(end.done).toBe(true);
  expect(end.roundMs).toBe(end.elapsedMs);
  await expect(page.locator('[data-whack-done-score]')).toHaveText('7');
  await expect(page.locator('[data-whack-done-bonked]')).toHaveText('10');
  await expect(page.locator('.whack-overlay-done')).not.toHaveText(/game over/i);
});

test('Gopher Whack: the sun is drawn and crosses the sky', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);

  const sky = await page.locator('#gopher-screen .timed-sky').boundingBox();
  expect(sky, 'the sky is laid out').not.toBeNull();
  expect(sky!.height).toBeGreaterThanOrEqual(56);

  const sun = page.locator('#gopher-screen .timed-sun');
  const start = await sun.boundingBox();
  expect(start, 'the sun is laid out').not.toBeNull();
  expect(start!.width).toBeGreaterThanOrEqual(26);
  // At dawn the sun sits partly below the hills (the sky clips it), so check its centre.
  const dawn = { x: start!.x + start!.width / 2, y: start!.y + start!.height / 2 };
  expect(dawn.x).toBeGreaterThanOrEqual(sky!.x);
  expect(dawn.x).toBeLessThanOrEqual(sky!.x + sky!.width);
  expect(dawn.y).toBeGreaterThanOrEqual(sky!.y);
  expect(dawn.y).toBeLessThanOrEqual(sky!.y + sky!.height);

  await advance(page, 30_000);
  const noon = await sun.boundingBox();
  expect(noon, 'the sun is still laid out').not.toBeNull();
  expect(noon!.x + noon!.width / 2).toBeGreaterThan(dawn.x);
  expect(noon!.y + noon!.height / 2).toBeLessThan(dawn.y);
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  const size = `${viewport.width}×${viewport.height}`;

  test.describe(`Gopher Whack finish grace at ${size}`, () => {
    test.use({ viewport, hasTouch: true });

    test('a tap right after time runs out stays on the finish screen', async ({ page }) => {
      await startRound(page);
      const centre = await holeCentre(page, 7);
      await advance(page, 60_000);
      expect(await getView(page)).toBe('done');
      await page.touchscreen.tap(centre.x, centre.y);
      expect(await getView(page)).toBe('done');
      await page.mouse.click(centre.x, centre.y);
      expect(await getView(page)).toBe('done');

      // After the grace PLAY AGAIN has focus and works.
      const again = page.locator('[data-whack-again]');
      await expect(again).toBeFocused();
      await expect(page.locator('.whack-overlay-done')).not.toHaveClass(/is-settling/);
      await again.tap();
      expect(await getView(page)).toBe('playing');
    });

    test('a tap right after a rabbit penalty ends the round stays on the finish screen', async ({
      page,
    }) => {
      await startRound(page);
      const centre = await holeCentre(page, 7);
      await advance(page, 57_000);
      for (let i = 0; i < 3; i += 1) await bonk(page, 'rabbit', 7);
      expect(await getView(page)).toBe('done');
      await page.touchscreen.tap(centre.x, centre.y);
      expect(await getView(page)).toBe('done');
      await expect(page.locator('[data-whack-again]')).toBeFocused();
      expect(await getView(page)).toBe('done');
    });
  });
}

test('Gopher Whack: Enter right after the finish, or held from bonking, does not replay', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);
  await expect(page.locator('[data-whack-hole="0"]')).toBeFocused();

  // Enter during the grace, from a hole and from the page itself, is ignored.
  await advance(page, 60_000);
  expect(await getView(page)).toBe('done');
  await page.keyboard.press('Enter');
  expect(await getView(page)).toBe('done');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Enter');
  expect(await getView(page)).toBe('done');

  // A held Enter (key repeat) still does nothing once PLAY AGAIN has focus.
  const again = page.locator('[data-whack-again]');
  await page.keyboard.down('Enter');
  await expect(again).toBeFocused();
  await page.keyboard.down('Enter');
  expect(await getView(page)).toBe('done');
  await page.keyboard.up('Enter');

  // A fresh Enter replays, and focus lands on the first hole.
  await page.keyboard.press('Enter');
  expect(await getView(page)).toBe('playing');
  await expect(page.locator('[data-whack-hole="0"]')).toBeFocused();
});

test('Gopher Whack: only the main mouse button bonks', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startRound(page);
  const score = await page.evaluate(() => {
    const whack = window.__gopherWhack!;
    const hole = document.querySelector('[data-whack-hole="4"]')!;
    const press = (button: number) =>
      hole.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerType: 'mouse',
          button,
        }),
      );
    whack.spawn('gopher', 4);
    press(2);
    const afterRight = whack.getState().score;
    press(0);
    return { afterRight, afterLeft: whack.getState().score };
  });
  expect(score.afterRight).toBe(0);
  expect(score.afterLeft).toBe(1);
});
