import { describe, expect, it } from 'vitest';
import type { CritterKind } from '@/gopher/logic';
import { critterSvg, gardenMarkup, sunPosition, TIME_BONUS_LABEL } from '@/gopher/render';

describe('gopher garden view', () => {
  it('draws each critter as its own inline svg', () => {
    const kinds: CritterKind[] = ['gopher', 'hat', 'rabbit'];
    const svgs = kinds.map(critterSvg);
    for (const svg of svgs) {
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).toContain('viewBox="0 0 100 100"');
      expect(svg).not.toContain('id=');
    }
    expect(new Set(svgs).size).toBe(3);
  });

  it('lays out nine labelled holes and a sun', () => {
    const html = gardenMarkup();
    const holes = [...html.matchAll(/data-whack-hole="(\d+)"/g)].map((m) => m[1]);
    expect(holes).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8']);
    expect(html).toContain('aria-label="Hole 9"');
    expect(html.match(/data-whack-sun/g)).toHaveLength(1);
    expect(html).not.toMatch(/\d+:\d+/);
  });

  it('moves the sun across the sky', () => {
    const near = (p: number, x: number, y: number): void => {
      const pos = sunPosition(p);
      expect(pos.x).toBeCloseTo(x);
      expect(pos.y).toBeCloseTo(y);
    };
    near(0, 0, 0);
    near(0.5, 50, 100);
    near(1, 100, 0);
    near(-1, 0, 0);
    near(2, 100, 0);
  });

  it('labels the time bonus without a countdown', () => {
    expect(TIME_BONUS_LABEL).toBe('+5s ☀︎');
    expect(gardenMarkup()).not.toContain('whack-time-pop');
  });
});
