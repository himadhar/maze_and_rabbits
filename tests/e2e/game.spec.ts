import { expect, test } from '@playwright/test';
import { clickIntroStart, gotoLevel, rescueNormals, waitForGame } from './helpers';

test('loads a square maze without page scrolling on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  const maze = page.locator('#maze-stage');
  await expect(maze).toBeVisible();
  const box = await maze.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs((box?.width ?? 0) - (box?.height ?? 0))).toBeLessThan(2);

  const scroll = await page.evaluate(() => ({
    overflowY: getComputedStyle(document.documentElement).overflow,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
  }));
  expect(scroll.overflowY).toBe('hidden');
  expect(scroll.scrollHeight).toBeLessThanOrEqual(scroll.clientHeight + 1);

  await expect(page.locator('#dpad')).toBeHidden();
  await expect(page.locator('#clean-btn')).toBeVisible();
});

test('moves the player with arrow keys and stops at walls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  const start = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());

  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(
    (originX) => (window.__mazeAndRabbits?.getPlayerPosition().x ?? 0) > originX + 10,
    start.x,
  );
  await page.keyboard.up('ArrowRight');

  const afterRight = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());
  expect(afterRight.x).toBeGreaterThan(start.x + 10);
  expect(afterRight.y).toBeCloseTo(start.y, 0);

  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(800);
  await page.keyboard.up('ArrowLeft');

  const againstWall = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());
  expect(againstWall.x).toBeGreaterThanOrEqual(64);
  expect(againstWall.x).toBeLessThanOrEqual(72);
});

test('SPACE and CLEAN share the same input action', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await page.keyboard.down('Space');
  const held = await page.evaluate(() => window.__mazeAndRabbits!.getInput().cleanHeld);
  expect(held).toBe(true);
  await page.keyboard.up('Space');

  const clean = page.locator('#clean-btn');
  const box = await clean.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  );
  await page.mouse.down();
  const fromButton = await page.evaluate(() => window.__mazeAndRabbits!.getInput().cleanHeld);
  expect(fromButton).toBe(true);
  await page.mouse.up();
});

test('resize and orientation changes keep player state and keep the maze square', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(200);
  await page.keyboard.up('ArrowRight');
  const before = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const afterPortrait = await page.evaluate(() => ({
    position: window.__mazeAndRabbits!.getPlayerPosition(),
    layout: window.__mazeAndRabbits!.getLayout?.() ?? null,
  }));
  expect(afterPortrait.position).toEqual(before);
  expect(afterPortrait.layout?.orientation).toBe('portrait');
  expect(afterPortrait.layout?.layoutMode).toBe('stacked');

  const portraitMaze = await page.locator('#maze-stage').boundingBox();
  expect(Math.abs((portraitMaze?.width ?? 0) - (portraitMaze?.height ?? 0))).toBeLessThan(2);
  await expect(page.locator('#dpad')).toBeVisible();

  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(150);
  const afterLandscape = await page.evaluate(() => ({
    position: window.__mazeAndRabbits!.getPlayerPosition(),
    layout: window.__mazeAndRabbits!.getLayout?.() ?? null,
  }));
  expect(afterLandscape.position).toEqual(before);
  expect(afterLandscape.layout?.orientation).toBe('landscape');
  expect(afterLandscape.layout?.layoutMode).toBe('landscape-sides');
});

test('fits the maze at a 320px mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await gotoLevel(page, 1);

  const maze = await page.locator('#maze-stage').boundingBox();
  expect(maze).not.toBeNull();
  expect(maze?.width ?? 0).toBeLessThanOrEqual(320);
  expect(Math.abs((maze?.width ?? 0) - (maze?.height ?? 0))).toBeLessThan(2);

  const dpadBtn = page.locator('[data-action="up"]');
  const buttonBox = await dpadBtn.boundingBox();
  expect(buttonBox?.width ?? 0).toBeGreaterThanOrEqual(44);
  expect(buttonBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  const start = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());
  const right = page.locator('[data-action="right"]');
  const rightBox = await right.boundingBox();
  expect(rightBox).not.toBeNull();
  await page.mouse.move(
    (rightBox?.x ?? 0) + (rightBox?.width ?? 0) / 2,
    (rightBox?.y ?? 0) + (rightBox?.height ?? 0) / 2,
  );
  await page.mouse.down();
  await page.waitForFunction(
    (originX) => (window.__mazeAndRabbits?.getPlayerPosition().x ?? 0) > originX + 10,
    start.x,
  );
  await page.mouse.up();
});

test('shows the basket counter and completes find-clean-collect', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/5');

  await page.waitForFunction(() => (window.__mazeAndRabbits?.getRabbits?.().length ?? 0) > 0, {
    timeout: 8_000,
  });

  const rabbit = await page.evaluate(() => window.__mazeAndRabbits!.getRabbits!()[0]);
  await page.evaluate(
    (position) => window.__mazeAndRabbits!.setPlayerPosition!(position.x, position.y),
    { x: rabbit.x, y: rabbit.y },
  );

  if (rabbit.kind === 'dirty') {
    await page.keyboard.down('Space');
    await page.waitForTimeout(80);
    await page.keyboard.up('Space');
    await page.waitForTimeout(450);
  }

  await page.waitForFunction(() => window.__mazeAndRabbits?.getBasket?.().collected === 1, {
    timeout: 8_000,
  });
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 1/5');
});

test('danger collision shows Game Over once and retry restarts the current level', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await expect(page.locator('#game-over')).toBeHidden();

  await page.evaluate(() => {
    const position = window.__mazeAndRabbits!.getPlayerPosition();
    window.__mazeAndRabbits!.spawnRabbit!('danger', position.x, position.y);
  });

  await page.waitForFunction(() => window.__mazeAndRabbits?.getGameOver?.() === true, {
    timeout: 8_000,
  });

  const overlay = page.locator('#game-over');
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText('GAME OVER');
  await expect(overlay).toContainText('You caught a rabbit');
  await expect(overlay).toContainText('with two black ears!');
  await expect(overlay).toContainText('Level:');
  await expect(overlay).toContainText('Rabbits rescued:');
  await expect(page.locator('[data-home]')).toBeEnabled();

  await page.locator('[data-retry]').click();
  await expect(overlay).toBeHidden();
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/5');
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getGameOver?.())).toBe(false);
});

test('renders desktop and mobile layouts without clipping the maze', async ({ page }) => {
  const viewports = [
    { name: 'desktop', width: 1280, height: 800 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'mobile-portrait', width: 390, height: 844 },
    { name: 'mobile-landscape', width: 844, height: 390 },
  ] as const;

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await gotoLevel(page, 1);
    const maze = await page.locator('#maze-stage').boundingBox();
    expect(maze).not.toBeNull();
    expect(maze?.width ?? 0).toBeLessThanOrEqual(viewport.width);
    expect(maze?.height ?? 0).toBeLessThanOrEqual(viewport.height);
    expect(Math.abs((maze?.width ?? 0) - (maze?.height ?? 0))).toBeLessThan(2);
    await page.screenshot({
      path: `test-results/viewports/${viewport.name}.png`,
      fullPage: true,
    });
  }
});

test('HUD score updates on rescue and Game Over shows the run score', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await rescueNormals(page, 1);
  await expect(page.locator('.hud-score')).toHaveText('150');
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getScore?.())).toBe(150);

  await page.evaluate(() => {
    const position = window.__mazeAndRabbits!.getPlayerPosition();
    window.__mazeAndRabbits!.spawnRabbit!('danger', position.x, position.y);
  });
  await page.waitForFunction(() => window.__mazeAndRabbits?.getGameOver?.() === true);
  await expect(page.locator('[data-game-over-score]')).toHaveText('150');
  await expect(page.locator('[data-game-over-rescued]')).toHaveText('1 / 5');
});

test('completing a level unlocks the next and Next Level loads its config', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await rescueNormals(page, 5);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true);

  const overlay = page.locator('#level-complete');
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText('LEVEL 1 COMPLETE');
  await expect(overlay).toContainText('1,500');
  await expect(overlay).toContainText('Best Time:');
  await expect(page.locator('[data-complete-home]')).toBeEnabled();

  await page.locator('[data-complete-primary]').click();
  await expect(overlay).toBeHidden();
  await expect(page.locator('.hud-level')).toHaveText('LV 2');
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/7');
  await expect(page.locator('.hud-score')).toHaveText('1,500');
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getLevel?.())).toBe(2);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getHighestUnlocked?.())).toBe(2);
});

test('returning users continue from the highest unlocked level', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);
  await rescueNormals(page, 5);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true);

  await page.goto('/');
  await page.waitForFunction(() => window.__mazeAndRabbits?.getScreen?.() === 'home');
  await page.locator('[data-home-play]').click();
  await expect(page.locator('[data-intro-title]')).toHaveText('LEVEL 2');
  await clickIntroStart(page);
  await waitForGame(page);
  await expect(page.locator('.hud-level')).toHaveText('LV 2');
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/7');
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getHighestUnlocked?.())).toBe(2);
});

test('?level=N is a QA hook and does not replace sequential unlocking', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 4);

  await expect(page.locator('.hud-level')).toHaveText('LV 4');
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/10');
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getLevel?.())).toBe(4);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getHighestUnlocked?.())).toBe(1);
});

test('retry after a later-level Game Over restarts that level, not Level 1', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 2);
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/7');

  await page.evaluate(() => {
    const position = window.__mazeAndRabbits!.getPlayerPosition();
    window.__mazeAndRabbits!.spawnRabbit!('danger', position.x, position.y);
  });
  await page.waitForFunction(() => window.__mazeAndRabbits?.getGameOver?.() === true);
  await page.locator('[data-retry]').click();

  await expect(page.locator('#game-over')).toBeHidden();
  await expect(page.locator('.hud-level')).toHaveText('LV 2');
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/7');
});

test('completing Level 10 shows YOU DID IT with score, best time, and exit paths', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 10);
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/15');

  await rescueNormals(page, 15);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true, {
    timeout: 15_000,
  });

  const overlay = page.locator('#level-complete');
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText('YOU DID IT!');
  await expect(overlay).toContainText('All the rabbits are safe!');
  await expect(overlay).toContainText('108');
  await expect(overlay).toContainText('Final Score:');
  await expect(overlay).toContainText('Best Time:');
  await expect(page.locator('[data-complete-primary]')).toHaveText('PLAY AGAIN');
  await expect(page.locator('[data-complete-levels]')).toBeVisible();
  await expect(page.locator('[data-complete-home]')).toBeVisible();
  expect(
    await page.evaluate(() => window.__mazeAndRabbits?.getRabbitVisuals?.()?.party),
  ).toBeGreaterThanOrEqual(3);

  await page.setViewportSize({ width: 320, height: 568 });
  const card = page.locator('#level-complete .game-over-card');
  const primary = page.locator('[data-complete-primary]');
  const levels = page.locator('[data-complete-levels]');
  const home = page.locator('[data-complete-home]');
  await expect(card).toBeVisible();
  await expect(primary).toBeVisible();
  const cardBox = await card.boundingBox();
  const primaryBox = await primary.boundingBox();
  const levelsBox = await levels.boundingBox();
  const homeBox = await home.boundingBox();
  expect(cardBox?.width ?? 0).toBeLessThanOrEqual(320);
  expect(primaryBox?.width ?? 0).toBeGreaterThan(0);
  expect(primaryBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(levelsBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(homeBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect((primaryBox?.y ?? 0) + (primaryBox?.height ?? 0)).toBeLessThanOrEqual(568 + 1);

  await page.locator('[data-complete-primary]').click();
  await expect(overlay).toBeHidden();
  await expect(page.locator('.hud-level')).toHaveText('LV 10');
  await expect(page.locator('.hud-baskets')).toHaveText('🧺 0/15');
});
