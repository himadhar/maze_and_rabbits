import { expect, test } from '@playwright/test';
import { waitForScreen } from './helpers';

test('Garden Snake: new card invites, a run eats, dies at the fence and updates the card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForScreen(page, 'games');

  const card = page.locator('[data-game-id="garden-snake"]');
  await expect(card).toHaveClass(/is-new/);
  await expect(card.locator('.game-card-play')).toHaveText('PLAY NOW ▶');
  await expect(card.locator('.game-card-stat')).toHaveCount(0);

  await card.click();
  await waitForScreen(page, 'game-app');
  await expect(page.locator('#snake-screen')).toBeVisible();
  expect(await page.evaluate(() => window.__gardenSnake?.getView())).toBe('menu');
  await page.locator('[data-snake-mode="walls"]').click();
  await page.locator('[data-snake-play]').click();
  expect(await page.evaluate(() => window.__gardenSnake?.getView())).toBe('ready');

  await page.keyboard.press('ArrowUp');
  expect(await page.evaluate(() => window.__gardenSnake?.getView())).toBe('playing');

  // Drive ticks synchronously so the real game loop can't race the test.
  const afterEat = await page.evaluate(() => {
    const snake = window.__gardenSnake!;
    snake.tick();
    const { head } = snake.getState();
    snake.placeFood(head.x, head.y - 1);
    snake.tick();
    return snake.getState();
  });
  expect(afterEat.dir).toBe('up');
  expect(afterEat.score).toBe(10);
  expect(afterEat.eaten).toBe(1);

  await page.evaluate(() => {
    for (let i = 0; i < 30 && window.__gardenSnake!.getState().alive; i += 1) {
      window.__gardenSnake!.tick();
    }
  });
  await page.waitForFunction(() => window.__gardenSnake?.getView() === 'over');
  await expect(page.locator('[data-snake-over-title]')).toHaveText('BONK!');
  await expect(page.locator('[data-snake-over-score]')).toHaveText('10');
  await expect(page.locator('[data-snake-new-best]')).toBeVisible();

  await page.locator('.snake-overlay-over [data-snake-menu]').click();
  await expect(page.locator('[data-snake-menu-best]')).toHaveText('10');
  await page.locator('[data-snake-exit]').click();
  await waitForScreen(page, 'games');
  await expect(card).not.toHaveClass(/is-new/);
  await expect(card.locator('.game-card-stat').first()).toContainText('10');
  await expect(card.locator('.game-card-play')).toHaveText('PLAY');
});
