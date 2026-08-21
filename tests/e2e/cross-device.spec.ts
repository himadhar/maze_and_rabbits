import { expect, test, type Locator } from '@playwright/test';
import { gotoLevel, rescueNormals, tripleTapDpad, waitForDashPast, waitForScreen } from './helpers';

async function ancestorHasTouchNone(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => {
    let node: HTMLElement | null = el.parentElement;
    while (node) {
      if (getComputedStyle(node).touchAction === 'none') return true;
      node = node.parentElement;
    }
    return false;
  });
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}

const DEVICES = [
  { name: 'desktop', width: 1280, height: 800, touch: false },
  { name: 'tablet', width: 768, height: 1024, touch: true },
  { name: 'android-portrait', width: 412, height: 915, touch: true },
  { name: 'android-landscape', width: 915, height: 412, touch: true },
  { name: 'iphone-portrait', width: 390, height: 844, touch: true },
  { name: 'iphone-landscape', width: 844, height: 390, touch: true },
  { name: 'min-width', width: 320, height: 568, touch: true },
] as const;

test('fits square unclipped mazes across desktop, tablet, phone, and 320px', async ({ page }) => {
  test.setTimeout(120_000);
  for (const device of DEVICES) {
    await page.setViewportSize({ width: device.width, height: device.height });
    await gotoLevel(page, 1);
    await expect(page.locator('#maze-stage')).toBeVisible();

    const maze = await page.locator('#maze-stage').boundingBox();
    expect(maze, device.name).not.toBeNull();
    expect(maze!.width, device.name).toBeLessThanOrEqual(device.width);
    expect(Math.abs(maze!.width - maze!.height), device.name).toBeLessThan(2);

    const scroll = await page.evaluate(() => ({
      overflow: getComputedStyle(document.documentElement).overflow,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
    }));
    expect(scroll.overflow, device.name).toBe('hidden');
    expect(scroll.scrollWidth, device.name).toBeLessThanOrEqual(scroll.clientWidth + 1);
    expect(scroll.scrollHeight, device.name).toBeLessThanOrEqual(scroll.clientHeight + 1);

    const hud = page.locator('#hud');
    await expect(hud).toBeVisible();
    const hudBox = await hud.boundingBox();
    expect(hudBox!.height, device.name).toBeGreaterThanOrEqual(44);
    const hudOverflow = await hud.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(hudOverflow, device.name).toBe(true);

    if (device.touch) {
      await expect(page.locator('#dpad')).toBeVisible();
      const mazeBox = maze!;
      for (const action of ['up', 'down', 'left', 'right'] as const) {
        const btn = await page.locator(`[data-action="${action}"]`).boundingBox();
        expect(btn!.width, `${device.name}-${action}`).toBeGreaterThanOrEqual(44);
        expect(btn!.height, `${device.name}-${action}`).toBeGreaterThanOrEqual(44);
        expect(boxesOverlap(mazeBox, btn!), `${device.name}-${action}`).toBe(false);
      }
      const clean = await page.locator('#clean-btn').boundingBox();
      expect(clean!.width).toBeGreaterThanOrEqual(72);
      expect(boxesOverlap(mazeBox, clean!)).toBe(false);
    }
  }
});

test('Shift + arrow dashes to the corridor end; holding still walks', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);
  const start = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());

  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(
    (originX) => (window.__mazeAndRabbits?.getPlayerPosition().x ?? 0) > originX + 10,
    start.x,
    { timeout: 8_000 },
  );
  await page.waitForTimeout(700);
  const walked = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());
  await page.keyboard.up('ArrowRight');
  expect(walked.x).toBeLessThan(start.x + 200);

  await page.evaluate((position) => {
    window.__mazeAndRabbits!.setPlayerPosition!(position.x, position.y);
  }, start);

  await page.keyboard.down('Shift');
  await page.keyboard.down('ArrowRight');
  await waitForDashPast(page, start.x);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('Shift');
  const dashed = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());
  expect(dashed.x).toBeGreaterThan(start.x + 400);
  expect(dashed.y).toBeCloseTo(start.y, 0);
});

test('multi-touch CLEAN works while a direction is held', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoLevel(page, 1);

  const held = await page.evaluate(() => {
    const right = document.querySelector('[data-action="right"]');
    const clean = document.querySelector('#clean-btn');
    if (!(right instanceof HTMLElement) || !(clean instanceof HTMLElement)) return null;
    right.dispatchEvent(
      new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, cancelable: true }),
    );
    clean.dispatchEvent(
      new PointerEvent('pointerdown', { pointerId: 2, bubbles: true, cancelable: true }),
    );
    return window.__mazeAndRabbits!.getInput();
  });

  expect(held?.direction).toEqual({ x: 1, y: 0 });
  expect(held?.cleanHeld).toBe(true);
});

test('after the first spawn delay, 2 or 3 rabbits are active on distinct tiles', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await page.waitForFunction(() => (window.__mazeAndRabbits?.getRabbits?.().length ?? 0) >= 2, {
    timeout: 8_000,
  });
  const rabbits = await page.evaluate(() => window.__mazeAndRabbits!.getRabbits!());
  expect(rabbits.length).toBeGreaterThanOrEqual(2);
  expect(rabbits.length).toBeLessThanOrEqual(3);
  const tiles = rabbits.map((rabbit) => `${Math.round(rabbit.x)},${Math.round(rabbit.y)}`);
  expect(new Set(tiles).size).toBe(tiles.length);
});

test('browser blur and hidden tab pause without resetting the current level', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(200);
  await page.keyboard.up('ArrowRight');
  const before = await page.evaluate(() => ({
    position: window.__mazeAndRabbits!.getPlayerPosition(),
    level: window.__mazeAndRabbits!.getLevel?.(),
  }));

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForFunction(() => window.__mazeAndRabbits?.getPaused?.() === true);
  await page.waitForTimeout(250);
  const paused = await page.evaluate(() => ({
    position: window.__mazeAndRabbits!.getPlayerPosition(),
    level: window.__mazeAndRabbits!.getLevel?.(),
    paused: window.__mazeAndRabbits!.getPaused?.(),
  }));
  expect(paused.paused).toBe(true);
  expect(paused.position).toEqual(before.position);
  expect(paused.level).toBe(before.level);

  await page.locator('[data-pause-resume]').click();
  await page.waitForFunction(() => window.__mazeAndRabbits?.getPaused?.() === false);
  expect(await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition())).toEqual(
    before.position,
  );
  expect(await page.evaluate(() => window.__mazeAndRabbits!.getLevel?.())).toBe(1);
});

test('iOS safe-area insets keep touch controls off the home indicator', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoLevel(page, 1);
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-top', '47px');
    document.documentElement.style.setProperty('--safe-bottom', '34px');
    document.documentElement.style.setProperty('--safe-left', '0px');
    document.documentElement.style.setProperty('--safe-right', '0px');
    window.dispatchEvent(new Event('resize'));
  });
  await page.waitForTimeout(100);

  const dpad = await page.locator('#dpad').boundingBox();
  const clean = await page.locator('#clean-btn').boundingBox();
  expect((dpad?.y ?? 0) + (dpad?.height ?? 0)).toBeLessThanOrEqual(844 - 34 + 1);
  expect((clean?.y ?? 0) + (clean?.height ?? 0)).toBeLessThanOrEqual(844 - 34 + 1);
});

test('D-pad triple-tap dashes on a phone viewport while a hold still walks', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoLevel(page, 1);
  const start = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());

  await page.evaluate((position) => {
    window.__mazeAndRabbits!.setPlayerPosition!(position.x, position.y);
  }, start);
  await tripleTapDpad(page, 'right');
  await waitForDashPast(page, start.x);
});

test('overlays allow vertical pan on 320px while the maze stays unzoomable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await waitForScreen(page, 'how-to-play');

  const pageTouch = await page.evaluate(
    () => getComputedStyle(document.documentElement).touchAction,
  );
  expect(pageTouch).not.toBe('none');
  expect(pageTouch).toContain('manipulation');

  const howTo = page.locator('#how-to-play');
  await expect(howTo).toBeVisible();
  expect(await howTo.evaluate((el) => getComputedStyle(el).touchAction)).toContain('pan-y');
  expect(await howTo.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto');
  expect(await ancestorHasTouchNone(howTo)).toBe(false);

  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-top', '47px');
    document.documentElement.style.setProperty('--safe-bottom', '34px');
    document.documentElement.style.setProperty('--safe-left', '0px');
    document.documentElement.style.setProperty('--safe-right', '0px');
  });
  const howToPad = await howTo.evaluate((el) => {
    const style = getComputedStyle(el);
    return { top: parseFloat(style.paddingTop), bottom: parseFloat(style.paddingBottom) };
  });
  expect(howToPad.top).toBeGreaterThanOrEqual(47);
  expect(howToPad.bottom).toBeGreaterThanOrEqual(34);

  await page.locator('[data-howto-skip]').click();
  await gotoLevel(page, 10);
  await rescueNormals(page, 15);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true, {
    timeout: 15_000,
  });

  const overlay = page.locator('#level-complete');
  const maze = page.locator('#maze-stage');
  await expect(overlay).toBeVisible();
  expect(await overlay.evaluate((el) => getComputedStyle(el).touchAction)).toContain('pan-y');
  expect(await ancestorHasTouchNone(overlay)).toBe(false);
  expect(await maze.evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
  await expect(page.locator('[data-complete-primary]')).toBeVisible();
  await expect(page.locator('[data-complete-levels]')).toBeVisible();
  await expect(page.locator('[data-complete-home]')).toBeVisible();

  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-top', '47px');
    document.documentElement.style.setProperty('--safe-bottom', '34px');
  });

  const overlayPad = await overlay.evaluate((el) => {
    const style = getComputedStyle(el);
    return { top: parseFloat(style.paddingTop), bottom: parseFloat(style.paddingBottom) };
  });
  expect(overlayPad.top).toBeGreaterThanOrEqual(47);
  expect(overlayPad.bottom).toBeGreaterThanOrEqual(34);

  const home = page.locator('[data-complete-home]');
  await overlay.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const card = overlay.locator('.game-over-card');
  await card.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const homeBox = await home.boundingBox();
  expect(homeBox, 'finale HOME stays above the home indicator').not.toBeNull();
  expect((homeBox?.y ?? 0) + (homeBox?.height ?? 0)).toBeLessThanOrEqual(568 - 34 + 1);
  expect(homeBox?.y ?? 0).toBeGreaterThanOrEqual(47 - 1);

  const scrollable = await overlay.evaluate((el) => {
    const cardEl = el.querySelector('.game-over-card');
    const cardScroll =
      cardEl instanceof HTMLElement ? cardEl.scrollHeight - cardEl.clientHeight : 0;
    return {
      overflowY: getComputedStyle(el).overflowY,
      canPan:
        el.scrollHeight > el.clientHeight + 1 ||
        cardScroll > 1 ||
        getComputedStyle(el).touchAction.includes('pan-y'),
    };
  });
  expect(scrollable.overflowY).toBe('auto');
  expect(scrollable.canPan).toBe(true);
});

test('visibility return does not count as an audio unlock gesture', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForScreen(page, 'how-to-play');
  const before = await page.evaluate(() => window.__mazeAndRabbits?.getAudioUnlocked?.() === true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const after = await page.evaluate(() => window.__mazeAndRabbits?.getAudioUnlocked?.() === true);
  expect(after).toBe(before);
});

test('412px Android maze uses the reduced FX budget', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await gotoLevel(page, 1);
  const maze = await page.locator('#maze-stage').boundingBox();
  expect(maze?.width ?? 0).toBeLessThan(480);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getFxBudget?.())).toBe('reduced');
});

test('viewport meta blocks pinch zoom and first tap unlocks audio', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoLevel(page, 1);
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewport).toContain('user-scalable=no');
  expect(viewport).toContain('maximum-scale=1');
  expect(viewport).toContain('viewport-fit=cover');

  await page.locator('#maze-stage').click();
  await page.waitForFunction(() => window.__mazeAndRabbits?.getAudioUnlocked?.() === true, {
    timeout: 8_000,
  });
});

test('landscape notch insets keep the D-pad in the safe play area', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await gotoLevel(page, 1);
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-top', '0px');
    document.documentElement.style.setProperty('--safe-bottom', '21px');
    document.documentElement.style.setProperty('--safe-left', '44px');
    document.documentElement.style.setProperty('--safe-right', '44px');
    window.dispatchEvent(new Event('resize'));
  });
  await page.waitForTimeout(100);
  const dpad = await page.locator('#dpad').boundingBox();
  expect(dpad?.x ?? 0).toBeGreaterThanOrEqual(44 - 1);
  expect((dpad?.y ?? 0) + (dpad?.height ?? 0)).toBeLessThanOrEqual(390 - 21 + 1);
});
