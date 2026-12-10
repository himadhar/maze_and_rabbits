import { expect, type Page } from '@playwright/test';

const GAME_READY_MS = 20_000;
const DASH_MS = 15_000;
const RESCUE_MS = 8_000;

export async function waitForGame(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__mazeAndRabbits?.ready === true, undefined, {
    timeout: GAME_READY_MS,
  });
  await expect(page.locator('#maze-stage canvas')).toBeVisible({ timeout: GAME_READY_MS });
}

export async function waitForScreen(page: Page, screen: string): Promise<void> {
  await page.waitForFunction((name) => window.__mazeAndRabbits?.getScreen?.() === name, screen, {
    timeout: GAME_READY_MS,
  });
}

/** Load the app (it opens on the Games home) and open Maze and Rabbits from its card. */
export async function openMaze(page: Page, expected: 'home' | 'how-to-play'): Promise<void> {
  await page.goto('/');
  await waitForScreen(page, 'games');
  await page.locator('[data-game-id="maze-and-rabbits"]').click();
  await waitForScreen(page, expected);
}

export async function gotoLevel(page: Page, level: number): Promise<void> {
  await page.goto(`/?level=${level}`, { waitUntil: 'domcontentloaded' });
  await waitForGame(page);
}

export async function rescueNormals(page: Page, count: number): Promise<void> {
  for (let collected = 1; collected <= count; collected += 1) {
    await page.evaluate(() => {
      const position = window.__mazeAndRabbits!.getPlayerPosition();
      window.__mazeAndRabbits!.spawnRabbit!('normal', position.x, position.y);
    });
    await page.waitForFunction(
      (n) => window.__mazeAndRabbits?.getBasket?.().collected === n,
      collected,
      { timeout: RESCUE_MS },
    );
  }
}

export async function clickIntroStart(page: Page): Promise<void> {
  await page.locator('[data-intro-start]').click({ noWaitAfter: true });
}

export async function waitForDashPast(page: Page, originX: number): Promise<void> {
  await page.waitForFunction(
    (x) => (window.__mazeAndRabbits?.getPlayerPosition().x ?? 0) > x + 400,
    originX,
    { timeout: DASH_MS },
  );
}

export async function tripleTapDpad(
  page: Page,
  action: 'right' | 'left' | 'up' | 'down',
): Promise<void> {
  await page.evaluate((dir) => {
    const button = document.querySelector(`[data-action="${dir}"]`);
    if (!(button instanceof HTMLElement)) return;
    for (let i = 0; i < 3; i += 1) {
      button.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerId: 20 + i,
          bubbles: true,
          cancelable: true,
        }),
      );
      button.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerId: 20 + i,
          bubbles: true,
          cancelable: true,
        }),
      );
    }
  }, action);
}
