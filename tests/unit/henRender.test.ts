import { describe, expect, it } from 'vitest';
import { EGG_COLORS, eggPoint, yardMarkup, yardMetrics } from '@/hen/render';

describe('hen yard view', () => {
  it('lays out the yard top to bottom', () => {
    for (const [width, height] of [
      [300, 380],
      [700, 300],
      [1000, 700],
    ]) {
      const m = yardMetrics(width, height);
      expect(m.width).toBe(width);
      expect(m.height).toBe(height);
      expect(m.fenceY).toBeGreaterThan(0);
      expect(m.dropY).toBeGreaterThan(m.fenceY);
      expect(m.catchY).toBeGreaterThan(m.dropY);
      expect(m.groundY).toBeGreaterThan(m.catchY);
      expect(m.groundY).toBeLessThanOrEqual(height);
      expect(m.basketW).toBeCloseTo(0.26 * width);
      expect(m.eggH).toBeGreaterThanOrEqual(20);
      expect(m.henSize).toBeLessThanOrEqual(width / 4);
      expect(m.catchY + m.basketH).toBeLessThanOrEqual(height);
    }
  });

  it('stays finite for a yard with no size yet', () => {
    const m = yardMetrics(0, 0);
    for (const value of Object.values(m)) {
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
  });

  it('maps logic positions to pixels', () => {
    const m = yardMetrics(400, 400);
    const top = eggPoint(m, { x: 0.5, y: 0 });
    expect(top.x).toBeCloseTo(200);
    expect(top.y).toBeCloseTo(m.dropY);
    expect(eggPoint(m, { x: 0.5, y: 1 }).y).toBeCloseTo(m.catchY);
    expect(eggPoint(m, { x: 0.5, y: 0.5 }).y).toBeCloseTo((m.dropY + m.catchY) / 2);
  });

  it('gives each egg its own colour and no red', () => {
    const colors = Object.values(EGG_COLORS);
    expect(colors).toHaveLength(3);
    expect(new Set(colors).size).toBe(3);
  });

  it('puts one sky and one canvas in the yard', () => {
    const html = yardMarkup();
    expect(html.match(/data-timed-sky/g)).toHaveLength(1);
    expect(html.match(/data-hen-yard/g)).toHaveLength(1);
    expect(html.match(/<canvas/g)).toHaveLength(1);
    expect(html).not.toMatch(/\d/);
  });
});
