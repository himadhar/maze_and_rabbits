import { expect, test } from '@playwright/test';
import { gotoLevel } from './helpers';

test('world themes follow the level worlds without new maze geometry', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });

  await gotoLevel(page, 1);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getWorld?.())).toBe('Sunny Meadow');

  await gotoLevel(page, 4);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getWorld?.())).toBe('Autumn Forest');

  await gotoLevel(page, 7);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getWorld?.())).toBe('Winter Garden');

  await gotoLevel(page, 10);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getWorld?.())).toBe(
    'Celebration Garden',
  );
});

test('CLEAN keeps a single towel action and settings still mute playback flags', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.waitForFunction(() => window.__mazeAndRabbits?.getScreen?.() === 'how-to-play');
  await page.locator('[data-howto-skip]').click();
  await page.locator('[data-home-settings]').click();
  await page.locator('[data-setting="music"] [data-value="off"]').click();
  await page.locator('[data-setting="soundEffects"] [data-value="off"]').click();
  await page.locator('[data-setting="haptics"] [data-value="off"]').click();
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getSettings?.())).toMatchObject({
    music: false,
    soundEffects: false,
    haptics: false,
  });

  await page.locator('[data-settings-back]').click();
  await gotoLevel(page, 1);
  await expect(page.locator('#clean-btn')).toContainText('CLEAN');
  await expect(page.locator('#clean-btn .clean-towel')).toHaveCount(1);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getSettings?.())).toMatchObject({
    music: false,
    soundEffects: false,
    haptics: false,
  });
});

test('rabbits duck into the grass instead of popping off in one frame', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoLevel(page, 1);
  await page.evaluate(() => {
    const position = window.__mazeAndRabbits!.getPlayerPosition();
    window.__mazeAndRabbits!.spawnRabbit!('normal', position.x + 144, position.y);
    window.__mazeAndRabbits!.setRabbitTimers?.(40);
  });
  await page.waitForFunction(
    () => (window.__mazeAndRabbits?.getRabbitVisuals?.()?.hiding ?? 0) > 0,
    { timeout: 4_000 },
  );
  const duringHide = await page.evaluate(() => window.__mazeAndRabbits!.getRabbitVisuals!());
  expect(duringHide.hiding).toBeGreaterThan(0);
  await page.waitForFunction(
    () => (window.__mazeAndRabbits?.getRabbitVisuals?.()?.hiding ?? 1) === 0,
    { timeout: 4_000 },
  );
});
