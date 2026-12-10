import { expect, test } from '@playwright/test';
import {
  clickIntroStart,
  gotoLevel,
  openMaze,
  rescueNormals,
  waitForGame,
  waitForScreen,
} from './helpers';

test('first run shows How to Play, then Home with stacked actions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMaze(page, 'how-to-play');
  await expect(page.locator('#how-to-play')).toBeVisible();
  await expect(page.locator('#how-to-play')).toContainText('HOW TO PLAY');
  const hero = page.locator('.home-hero');
  await expect(hero).toBeVisible();
  expect(await hero.evaluate((el) => el instanceof HTMLImageElement && el.naturalWidth > 0)).toBe(
    true,
  );
  await page.locator('[data-howto-skip]').click();
  await waitForScreen(page, 'home');

  const home = page.locator('#home-screen');
  await expect(home).toBeVisible();
  await expect(home).toContainText('MAZE');
  await expect(home).toContainText('RABBITS');
  await expect(hero).toBeVisible();
  await expect(page.locator('[data-home-play]')).toBeVisible();
  await expect(page.locator('[data-home-levels]')).toBeVisible();
  await expect(page.locator('[data-home-howto]')).toBeVisible();
  await expect(page.locator('[data-home-settings]')).toBeVisible();

  const playBox = await page.locator('[data-home-play]').boundingBox();
  const levelsBox = await page.locator('[data-home-levels]').boundingBox();
  expect(playBox?.height ?? 0).toBeGreaterThanOrEqual(48);
  expect((levelsBox?.y ?? 0) - ((playBox?.y ?? 0) + (playBox?.height ?? 0))).toBeGreaterThan(4);
});

test('PLAY launches the highest unlocked unfinished level from Home', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);
  await rescueNormals(page, 5);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true);

  await openMaze(page, 'home');
  await page.locator('[data-home-play]').click();
  await waitForScreen(page, 'level-intro');
  await expect(page.locator('[data-intro-title]')).toHaveText('LEVEL 2');
  await expect(page.locator('[data-intro-goal]')).toHaveText('Rescue 7 rabbits');
  await expect(page.locator('[data-intro-warning]')).toBeVisible();
  await clickIntroStart(page);
  await waitForGame(page);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getLevel?.())).toBe(2);
});

test('level select locks later levels and does not skip ahead', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMaze(page, 'how-to-play');
  await page.locator('[data-howto-skip]').click();
  await waitForScreen(page, 'home');
  await page.locator('[data-home-levels]').click();
  await waitForScreen(page, 'level-select');

  await expect(page.locator('[data-level="1"]')).toBeEnabled();
  await expect(page.locator('[data-level="2"]')).toBeDisabled();
  await expect(page.locator('[data-level="2"]')).toHaveText('🔒');
  await page.locator('[data-level="2"]').click({ force: true });
  await expect(page.locator('#level-select')).toBeVisible();

  await page.locator('[data-level="1"]').click();
  await waitForScreen(page, 'level-intro');
  await expect(page.locator('[data-intro-title]')).toHaveText('LEVEL 1');
});

test('HOME from Game Over returns to Home without restarting the level', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 2);
  await page.evaluate(() => {
    const position = window.__mazeAndRabbits!.getPlayerPosition();
    window.__mazeAndRabbits!.spawnRabbit!('danger', position.x, position.y);
  });
  await page.waitForFunction(() => window.__mazeAndRabbits?.getGameOver?.() === true);
  await page.locator('[data-home]').click();
  await waitForScreen(page, 'home');
  await expect(page.locator('#game-over')).toBeHidden();
  await expect(page.locator('#home-screen')).toBeVisible();
  expect(await page.evaluate(() => window.__mazeAndRabbits?.ready)).toBe(false);

  await page.locator('[data-home-play]').click();
  await expect(page.locator('[data-intro-title]')).toHaveText('LEVEL 1');
});

test('LEVEL SELECT from Level 10 complete returns to the level grid', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 10);
  await rescueNormals(page, 15);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true, {
    timeout: 15_000,
  });
  await page.locator('[data-complete-levels]').click();
  await waitForScreen(page, 'level-select');
  await expect(page.locator('#level-select')).toBeVisible();
  await expect(page.locator('#level-complete')).toBeHidden();
});

test('HOME from Level Complete returns to Home', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);
  await rescueNormals(page, 5);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true);
  await page.locator('[data-complete-home]').click();
  await waitForScreen(page, 'home');
  await expect(page.locator('#level-complete')).toBeHidden();
});

test('pause freezes timers and resume keeps player state', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);

  await page.evaluate(() => {
    const position = window.__mazeAndRabbits!.getPlayerPosition();
    window.__mazeAndRabbits!.spawnRabbit!('normal', position.x + 96, position.y);
  });
  const start = await page.evaluate(() => window.__mazeAndRabbits!.getPlayerPosition());

  await page.keyboard.press('Escape');
  await waitForScreen(page, 'paused');
  await expect(page.locator('#pause-overlay')).toBeVisible();
  const frozen = await page.evaluate(() => ({
    remaining: window.__mazeAndRabbits!.getRabbits!()[0]?.remainingVisibleMs ?? 0,
    position: window.__mazeAndRabbits!.getPlayerPosition(),
    paused: window.__mazeAndRabbits!.getPaused?.(),
  }));
  expect(frozen.paused).toBe(true);
  expect(frozen.position).toEqual(start);
  await page.waitForTimeout(300);

  const stillFrozen = await page.evaluate(() => ({
    remaining: window.__mazeAndRabbits!.getRabbits!()[0]?.remainingVisibleMs ?? 0,
    position: window.__mazeAndRabbits!.getPlayerPosition(),
  }));
  expect(stillFrozen.remaining).toBe(frozen.remaining);
  expect(stillFrozen.position).toEqual(start);

  await page.locator('[data-pause-resume]').click();
  await waitForScreen(page, 'playing');
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => ({
    remaining: window.__mazeAndRabbits!.getRabbits!()[0]?.remainingVisibleMs ?? 0,
    paused: window.__mazeAndRabbits!.getPaused?.(),
  }));
  expect(after.paused).toBe(false);
  expect(after.remaining).toBeLessThan(frozen.remaining);
});

test('settings persist locally without requiring audio playback', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMaze(page, 'how-to-play');
  await page.locator('[data-howto-skip]').click();
  await waitForScreen(page, 'home');
  await page.locator('[data-home-settings]').click();
  await waitForScreen(page, 'settings');

  await page.locator('[data-setting="music"] [data-value="off"]').click();
  await page.locator('[data-setting="touchControls"] [data-value="on"]').click();
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getSettings?.())).toMatchObject({
    music: false,
    touchControls: 'on',
  });

  await openMaze(page, 'home');
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getTutorialCompleted?.())).toBe(true);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getSettings?.())).toMatchObject({
    music: false,
    touchControls: 'on',
  });
});

test('Games home shows the Maze and Rabbits card with the player’s stats', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoLevel(page, 1);
  await rescueNormals(page, 5);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true);

  await page.goto('/');
  await waitForScreen(page, 'games');
  const card = page.locator('[data-game-id="maze-and-rabbits"]');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Maze and Rabbits');
  await expect(card.locator('.game-card-stat').first()).toContainText('1/10');
  await expect(page.locator('[data-games-profile-name]')).toHaveText('Player 1');
  await expect(page.locator('.home-hero')).toBeHidden();

  await card.click();
  await waitForScreen(page, 'home');
  await page.locator('[data-home-games]').click();
  await waitForScreen(page, 'games');
  await expect(page.locator('#games-screen')).toBeVisible();
});
