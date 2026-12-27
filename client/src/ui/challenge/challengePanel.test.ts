import { Text, type Container } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import { MUTATOR_IDS } from '@hk/engine/mutators';
import { loadLocale, LOCALES, setLocale, t } from '../../i18n';
import { deviceWith, findTap, rigShell } from '../../testkit/testShell';
import { LobbyScreen } from '../lobby/LobbyScreen';
import type { ChallengeLobby } from './challengePanel';

// The challenge panel in every language. In landscape a page stands in two columns over one back
// button, and the box once took its height from the right-hand one: the weekly's rules, on the left,
// ran down over the button in the languages that need more lines for them. A font's widths are not
// known here (text is measured by a fixed advance), so a line that ends beside the button counts
// too: a wider font would put it under it.

/** Every line on the page ends at least this far over the back button, in design units. */
const CLEAR = 10;

afterEach(() => setLocale('en'));

/** The texts under `root`, those under `but` left out. */
function lines(root: Container, but: Container): Text[] {
  if (root === but || !root.visible) return [];
  return root instanceof Text ? [root] : root.children.flatMap((c) => lines(c, but));
}

describe.each([[1280, 720], [1920, 1080], [1024, 768], [390, 844]])('the challenge panel at %ix%i', (w, h) => {
  it('keeps every line over the back button, in every language', { timeout: 60_000 }, async () => {
    const wide = w > h;
    const rig = await rigShell({
      storage: deviceWith({ firstRunDone: true, level: 18, chapter: 6, cleared: 5, runs: 46 }),
      device: wide ? 'desktop' : 'mobile',
      sideways: wide,
      query: '?challenge',
    });
    rig.app.renderer.screen.width = w;
    rig.app.renderer.screen.height = h;
    await rig.shell.start();
    await rig.until(() => rig.shell.place() === 'lobby');
    await rig.tick(2);
    const screen = rig.shell['screen'];
    if (!(screen instanceof LobbyScreen)) throw new Error('not in the lobby');
    const ui = screen['challenge'];
    const lobby = ui['current']()!;
    const under: string[] = [];
    for (const locale of LOCALES) {
      expect(await loadLocale(locale), locale).toBe(true);
      setLocale(locale);
      for (const tab of ['daily', 'weekly'] as const) {
        for (const mutator of [null, ...MUTATOR_IDS]) {
          const shown: ChallengeLobby = { ...lobby, [tab]: { ...lobby[tab]!, challenge: { ...lobby[tab]!.challenge, mutator } } };
          Object.assign(ui, { current: () => shown, open: true, tab });
          const frame = screen['frame']!;
          const page = ui.overlay(frame.w, frame.h)!;
          const back = findTap(page, t('common.back'))!;
          const k = back.parent!.scale.x;
          const top = back.getBounds().y;
          const low = lines(page, back).map((l) => ({ l, gap: (top - l.getBounds().maxY) / k })).sort((a, b) => a.gap - b.gap)[0];
          if (!(low.gap >= CLEAR)) under.push(`${locale} ${tab} ${mutator}: "${low.l.text}" ${Math.round(low.gap)}`);
          page.destroy({ children: true });
        }
      }
    }
    expect(under).toEqual([]);
  });
});
