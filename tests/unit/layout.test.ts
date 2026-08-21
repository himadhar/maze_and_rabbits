import { describe, expect, it } from 'vitest';
import { LAYOUT, LOGICAL_SIZE } from '@/game/config/constants';
import { computeLayout } from '@/game/layout/computeLayout';

describe('computeLayout', () => {
  it('keeps the maze square on desktop and independent of CSS size', () => {
    const layout = computeLayout({
      viewport: { width: 1280, height: 800 },
      showTouchControls: false,
    });

    expect(layout.layoutMode).toBe('desktop');
    expect(layout.showDpad).toBe(false);
    expect(layout.mazeSize).toBeGreaterThan(0);
    expect(layout.scale).toBe(layout.mazeSize / LOGICAL_SIZE);
    expect(layout.mazeSize).toBe(
      Math.floor(
        Math.min(
          1280 - LAYOUT.margin * 2,
          800 - LAYOUT.hudHeight - LAYOUT.hudGap - LAYOUT.desktopCleanHeight - LAYOUT.margin * 2,
        ),
      ),
    );
  });

  it('uses stacked HUD / maze / controls on a mobile portrait phone', () => {
    const layout = computeLayout({
      viewport: { width: 390, height: 844 },
      showTouchControls: true,
    });

    expect(layout.breakpoint).toBe('mobile');
    expect(layout.orientation).toBe('portrait');
    expect(layout.layoutMode).toBe('stacked');
    expect(layout.showDpad).toBe(true);
    expect(layout.mazeSize).toBe(390 - LAYOUT.margin * 2);
    expect(layout.touchButtonSize).toBeGreaterThanOrEqual(LAYOUT.minTouchTarget);
    expect(layout.cleanButtonSize).toBeGreaterThanOrEqual(72);
  });

  it('fits a square maze at the 320px minimum width without overflowing', () => {
    const layout = computeLayout({
      viewport: { width: 320, height: 568 },
      showTouchControls: true,
    });

    expect(layout.mazeSize).toBeLessThanOrEqual(320);
    expect(layout.mazeSize + LAYOUT.margin * 2).toBeLessThanOrEqual(320);
    expect(
      layout.hudHeight +
        LAYOUT.hudGap +
        layout.mazeSize +
        layout.controlsHeight +
        LAYOUT.margin * 2,
    ).toBeLessThanOrEqual(568);
  });

  it('still fits a square maze at 320px with iPhone notch and home indicator', () => {
    const layout = computeLayout({
      viewport: {
        width: 320,
        height: 568,
        safeTop: 47,
        safeBottom: 34,
        safeLeft: 0,
        safeRight: 0,
      },
      showTouchControls: true,
    });

    expect(layout.mazeSize).toBeGreaterThan(0);
    expect(layout.mazeSize + LAYOUT.margin * 2).toBeLessThanOrEqual(320);
    expect(
      layout.hudHeight +
        LAYOUT.hudGap +
        layout.mazeSize +
        layout.controlsHeight +
        LAYOUT.margin * 2,
    ).toBeLessThanOrEqual(568 - 47 - 34);
  });

  it('moves controls to the sides in mobile landscape', () => {
    const layout = computeLayout({
      viewport: { width: 844, height: 390 },
      showTouchControls: true,
    });

    expect(layout.orientation).toBe('landscape');
    expect(layout.layoutMode).toBe('landscape-sides');
    expect(layout.sideControlsWidth).toBeGreaterThan(0);
    expect(layout.mazeSize).toBeGreaterThan(0);
    expect(layout.mazeSize).toBeLessThanOrEqual(390);
  });

  it('recomputes scale on orientation change without depending on previous layout', () => {
    const portrait = computeLayout({
      viewport: { width: 390, height: 844 },
      showTouchControls: true,
    });
    const landscape = computeLayout({
      viewport: { width: 844, height: 390 },
      showTouchControls: true,
    });

    expect(portrait.layoutMode).not.toBe(landscape.layoutMode);
    expect(portrait.scale).not.toBe(landscape.scale);
  });

  it('subtracts iOS safe-area insets from the available maze space', () => {
    const withoutSafe = computeLayout({
      viewport: { width: 390, height: 844 },
      showTouchControls: true,
    });
    const withSafe = computeLayout({
      viewport: {
        width: 390,
        height: 844,
        safeTop: 0,
        safeBottom: 0,
        safeLeft: 24,
        safeRight: 24,
      },
      showTouchControls: true,
    });

    expect(withSafe.mazeSize).toBeLessThan(withoutSafe.mazeSize);
  });

  it('uses a tablet stacked layout between 768 and 1023 px', () => {
    const layout = computeLayout({
      viewport: { width: 768, height: 1024 },
      showTouchControls: true,
    });

    expect(layout.breakpoint).toBe('tablet');
    expect(layout.layoutMode).toBe('stacked');
  });

  it('fits square mazes on iPhone, Android, and tablet landscape without overflow', () => {
    const devices = [
      { name: 'iphone-portrait', width: 390, height: 844, touch: true },
      { name: 'iphone-landscape', width: 844, height: 390, touch: true },
      { name: 'android-portrait', width: 412, height: 915, touch: true },
      { name: 'android-landscape', width: 915, height: 412, touch: true },
      { name: 'ipad', width: 768, height: 1024, touch: true },
      { name: 'desktop', width: 1280, height: 800, touch: false },
    ] as const;

    for (const device of devices) {
      const layout = computeLayout({
        viewport: { width: device.width, height: device.height },
        showTouchControls: device.touch,
      });
      const usedWidth = layout.mazeSize + layout.sideControlsWidth * 2 + LAYOUT.margin * 2;
      const usedHeight =
        layout.hudHeight +
        LAYOUT.hudGap +
        layout.mazeSize +
        layout.controlsHeight +
        LAYOUT.margin * 2;

      expect(layout.mazeSize, device.name).toBeGreaterThan(0);
      expect(usedWidth, device.name).toBeLessThanOrEqual(device.width);
      expect(usedHeight, device.name).toBeLessThanOrEqual(device.height);
      expect(layout.touchButtonSize, device.name).toBeGreaterThanOrEqual(LAYOUT.minTouchTarget);
    }
  });
});
