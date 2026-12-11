import { Container, Text, Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { TAG_IDS } from '@hk/engine';
import { installHeadless } from '../../testkit/headless';
import type { IconSheet } from '../hud/buildBar';
import { bonusLine, tagName } from '../hud/synergyRows';
import { synergyHeight, synergyTab, synergyWidth, tagCards } from './synergyTab';

// The Codex's Synergies view: every tag with its cards, in a 9:16 phone and the shortest landscape lobby.

/** Every icon id draws as a white square. */
class AllIcons extends Map<string, Texture> {
  override get(): Texture {
    return Texture.WHITE;
  }
}
installHeadless();
const ICONS: IconSheet = new AllIcons();

function texts(root: Container): string[] {
  const out: string[] = [];
  const walk = (c: Container) => {
    if (c instanceof Text) out.push(c.text);
    c.children.forEach((k) => walk(k));
  };
  walk(root);
  return out;
}

describe('synergyTab', () => {
  it('lists every tag with the cards that carry it, a two-tag card under both', () => {
    for (const tag of TAG_IDS) expect(tagCards(tag).length).toBeGreaterThanOrEqual(4);
    expect(tagCards('guard')).toEqual(expect.arrayContaining(['lions', 'wooden', 'vow', 'quell', 'karma']));
    expect(tagCards('kungfu')).toContain('wooden');
    expect(tagCards('fire')).toEqual(expect.arrayContaining(['lanterns', 'oil']));
  });

  it('fits above the tab bar in portrait and landscape', () => {
    expect(synergyHeight(false)).toBeLessThanOrEqual(1920 - 190 - 190 - 20);
    expect(synergyHeight(true)).toBeLessThanOrEqual(1440 - 190 - 190 - 20);
    expect(synergyWidth(false)).toBeLessThanOrEqual(1080 - 2 * 50);
    expect(synergyWidth(true)).toBeLessThanOrEqual(2560 - 2 * 120);
  });

  for (const wide of [false, true]) {
    it(`draws every tag and the picked one's tiers inside its own size (${wide ? 'landscape' : 'portrait'})`, () => {
      for (const pick of TAG_IDS) {
        const view = synergyTab(new Container(), ICONS, pick, () => {}, wide);
        const words = texts(view);
        for (const tag of TAG_IDS) expect(words).toContain(tagName(tag));
        expect(words).toContain(bonusLine(pick, 1));
        expect(words).toContain(bonusLine(pick, 2));
        // the panels' 8-unit outline reaches 4 past their boxes on each side
        const b = view.getLocalBounds();
        expect(b.width).toBeLessThanOrEqual(synergyWidth(wide) + 8);
        expect(b.height).toBeLessThanOrEqual(synergyHeight(wide) + 8);
      }
    });
  }

  it('picks another tag on a tap, not the one already shown', () => {
    const set = vi.fn();
    const view = synergyTab(new Container(), ICONS, 'fire', set);
    const cell = (tag: string) => view.children.find((c) => c.label === `synergy:${tag}`)!;
    cell('fire').emit('pointertap', {} as never);
    expect(set).not.toHaveBeenCalled();
    cell('guard').emit('pointertap', {} as never);
    expect(set).toHaveBeenCalledWith('guard');
  });
});
