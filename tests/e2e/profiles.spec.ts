import { expect, test } from '@playwright/test';
import { gotoLevel, rescueNormals, waitForScreen } from './helpers';

async function openHome(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/');
  await waitForScreen(page, 'home');
}

test('players keep separate progress, show on the leaderboard, and can be deleted', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  // Player 1 (auto-created) clears level 1.
  await gotoLevel(page, 1);
  await rescueNormals(page, 5);
  await page.waitForFunction(() => window.__mazeAndRabbits?.getComplete?.() === true);
  await openHome(page);
  await expect(page.locator('[data-home-profile-name]')).toHaveText('Player 1');

  // Add a player whose name uses game keys (W/A/S/D/Space) — typing must not be swallowed.
  await page.locator('[data-home-profile]').click();
  await waitForScreen(page, 'players');
  const input = page.locator('[data-player-new-name]');
  await input.click();
  await page.keyboard.type('Wanda Sd');
  await expect(input).toHaveValue('Wanda Sd');
  await page.keyboard.press('Enter');
  // A brand-new player is shown How to Play once.
  await waitForScreen(page, 'how-to-play');
  await page.locator('[data-howto-skip]').click();
  await waitForScreen(page, 'home');
  await expect(page.locator('[data-home-profile-name]')).toHaveText('Wanda Sd');

  // The new player starts fresh.
  await page.locator('[data-home-levels]').click();
  await waitForScreen(page, 'level-select');
  await expect(page.locator('[data-level="2"]')).toBeDisabled();
  await page.locator('[data-levels-back]').click();

  // Duplicate names are rejected with a message.
  await page.locator('[data-home-profile]').click();
  await input.fill('player 1');
  await page.locator('.player-add-btn').click();
  await expect(page.locator('[data-player-error]')).toHaveText('That name is already taken.');
  await page.locator('[data-players-back]').click();

  // Leaderboard lists only players with scores, and the choice survives a reload.
  await page.reload();
  await waitForScreen(page, 'home');
  await expect(page.locator('[data-home-profile-name]')).toHaveText('Wanda Sd');
  await page.locator('[data-home-leaderboard]').click();
  await waitForScreen(page, 'leaderboard');
  const rows = page.locator('[data-leaderboard-rows] tr');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Player 1');
  await expect(rows.first()).toContainText('1/10');
  await page.locator('[data-leaderboard-back]').click();

  // Switch back: Player 1 still has level 2 unlocked.
  await page.locator('[data-home-profile]').click();
  await page.locator('.player-row', { hasText: 'Player 1' }).locator('[data-player-pick]').click();
  await waitForScreen(page, 'home');
  await expect(page.locator('[data-home-profile-name]')).toHaveText('Player 1');
  await page.locator('[data-home-levels]').click();
  await expect(page.locator('[data-level="2"]')).toBeEnabled();
  await page.locator('[data-levels-back]').click();

  // Rename, then delete with a confirm step.
  await page.locator('[data-home-profile]').click();
  const wanda = page.locator('.player-row', { hasText: 'Wanda Sd' });
  await wanda.locator('[data-player-rename]').click();
  await page.locator('[data-player-edit-name]').fill('Wanda');
  await page.keyboard.press('Enter');
  const renamed = page.locator('.player-row', { hasText: 'Wanda' });
  await expect(renamed).toBeVisible();
  await renamed.locator('[data-player-delete]').click();
  await expect(renamed.locator('[data-player-delete]')).toHaveText('SURE?');
  await renamed.locator('[data-player-delete]').click();
  await expect(page.locator('.player-row')).toHaveCount(1);
  await expect(page.locator('.player-row [data-player-delete]')).toHaveCount(0);
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getProfiles?.())).toEqual([
    'Player 1',
  ]);
});

test('an existing pre-profile save is kept as Player 1', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('gameboard:profiles')) return;
    localStorage.setItem(
      'maze-and-rabbits-progress',
      JSON.stringify({ highestUnlockedLevel: 5, highScore: 4200, tutorialCompleted: true }),
    );
  });
  await openHome(page);
  await expect(page.locator('[data-home-profile-name]')).toHaveText('Player 1');
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getHighestUnlocked?.())).toBe(5);
});

test('settings are per device: switching players keeps them', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await waitForScreen(page, 'how-to-play');
  await page.locator('[data-howto-skip]').click();
  await waitForScreen(page, 'home');

  await page.locator('[data-home-settings]').click();
  await page.locator('[data-setting="music"] [data-value="off"]').click();
  await page.locator('[data-setting="touchControls"] [data-value="on"]').click();
  await page.locator('[data-settings-back]').click();

  await page.locator('[data-home-profile]').click();
  await page.locator('[data-player-new-name]').fill('Bo');
  await page.locator('.player-add-btn').click();
  await waitForScreen(page, 'how-to-play');
  await page.locator('[data-howto-skip]').click();
  await waitForScreen(page, 'home');

  const settings = await page.evaluate(() => window.__mazeAndRabbits?.getSettings?.());
  expect(settings).toMatchObject({ music: false, touchControls: 'on' });
  await page.reload();
  await waitForScreen(page, 'home');
  expect(await page.evaluate(() => window.__mazeAndRabbits?.getSettings?.())).toMatchObject({
    music: false,
  });
});

for (const [width, height] of [
  [1280, 800],
  [1366, 640],
  [844, 390],
  [667, 375],
  [390, 844],
  [320, 568],
] as const) {
  test(`home fits without scrolling at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      if (!localStorage.getItem('gameboard:profiles')) {
        localStorage.setItem(
          'maze-and-rabbits-progress',
          JSON.stringify({ tutorialCompleted: true }),
        );
      }
    });
    await openHome(page);
    const fit = await page.evaluate(() => {
      const card = document.querySelector('.home-card')!;
      const box = card.getBoundingClientRect();
      const chip = document.querySelector('[data-home-profile]')!.getBoundingClientRect();
      const buttons = [...card.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
      return {
        scrolls: card.scrollHeight > card.clientHeight + 1,
        chipOverlapsCard: chip.bottom > box.top && chip.right > box.left && chip.left < box.right,
        allButtonsVisible: buttons.every((b) => b.top >= box.top && b.bottom <= box.bottom),
        smallestButton: Math.min(...buttons.map((b) => b.height)),
      };
    });
    expect(fit.scrolls).toBe(false);
    expect(fit.chipOverlapsCard).toBe(false);
    expect(fit.allButtonsVisible).toBe(true);
    expect(fit.smallestButton).toBeGreaterThanOrEqual(44);
  });
}
