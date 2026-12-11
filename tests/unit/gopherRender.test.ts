import { describe, expect, it } from 'vitest';
import type { CritterKind } from '@/gopher/logic';
import { critterSvg, gardenMarkup } from '@/gopher/render';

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
    expect(html.match(/data-timed-sun/g)).toHaveLength(1);
    expect(html).not.toMatch(/\d+:\d+/);
    expect(gardenMarkup()).not.toContain('timed-pop');
  });
});
