import { Sprite, Text, type Container } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import { MUTATOR_IDS } from '@hk/engine/mutators';
import { STAGES } from '@hk/protocol';
import { loadLocale, LOCALES, setLocale, t } from '../../i18n';
import { deviceWith, findTap, rigShell } from '../../testkit/testShell';
import { LobbyScreen } from '../lobby/LobbyScreen';
import type { ChallengeLobby } from './challengeUi';

// The challenge panel in every language. In landscape a page stands in two columns over one back
// button, and the box once took its height from the right-hand one: the weekly's rules, on the left,
// ran down over the button in the languages that need more lines for them. A font's widths are not
// known here (text is measured by a fixed advance), so a line that ends beside the button counts
// too: a wider font would put it under it. And no line may lie on another one or on an icon: a long
// mutator once wrapped over the lines around it, a long reward's name ran over its jade.

/** Every line on the page ends at least this far over the back button, in design units. */
const CLEAR = 10;
/** How far two lines' boxes may reach into each other: the empty rim over and under the letters. */
const RIM = 6;
/** The largest icon on the page; a larger sprite is a panel's face. */
const ICON = 120;

afterEach(() => setLocale('en'));

/** The texts and icons under `root`, those under `but` left out. */
function parts(root: Container, but: Container): (Text | Sprite)[] {
  if (root === but || !root.visible) return [];
  if (root instanceof Text) return [root];
  if (root instanceof Sprite) return Math.max(root.width, root.height) <= ICON ? [root] : [];
  return root.children.flatMap((c) => parts(c, but));
}

/** Each line of `all` that lies on another or on an icon, in a page drawn at scale `k`. */
function clashes(all: (Text | Sprite)[], k: number): string[] {
  const boxes = all.map((p) => ({ name: p instanceof Text ? `"${p.text}"` : 'an icon', b: p.getBounds() }));
  return boxes.flatMap(({ name, b }, i) =>
    all[i] instanceof Text
      ? boxes.filter((o, j) =>
        (j > i || !(all[j] instanceof Text)) && Math.min(b.maxX, o.b.maxX) > Math.max(b.minX, o.b.minX)
        && Math.min(b.maxY, o.b.maxY) - Math.max(b.minY, o.b.minY) > RIM * k
      ).map((o) => `${name} on ${o.name}`)
      : []
  );
}

describe.each([[1280, 720], [1920, 1080], [1024, 768], [390, 844]])('the challenge panel at %ix%i', (w, h) => {
  it('keeps every line over the back button and off the others, in every language', { timeout: 60_000 }, async () => {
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
    const faults: string[] = [];
    let icons = 0;
    for (const locale of LOCALES) {
      expect(await loadLocale(locale), locale).toBe(true);
      setLocale(locale);
      for (const [tab, stage] of [['daily', undefined], ['weekly', undefined], ['daily', 3], ['weekly', 3]] as const) {
        for (const mutator of [null, ...MUTATOR_IDS]) {
          const challenge = { ...lobby[tab]!.challenge, mutator, ...(stage && { stage, waves: STAGES.waves }) };
          const shown: ChallengeLobby = { ...lobby, [tab]: { ...lobby[tab]!, challenge } };
          Object.assign(ui, { current: () => shown, open: true, tab });
          const frame = screen['frame']!;
          const page = ui.overlay(frame.w, frame.h)!;
          const back = findTap(page, t('common.back'))!;
          const k = back.parent!.scale.x;
          const top = back.getBounds().y;
          const all = parts(page, back);
          icons += all.filter((p) => p instanceof Sprite).length;
          for (const l of all) {
            const gap = (top - l.getBounds().maxY) / k;
            if (l instanceof Text && !(gap >= CLEAR))
              faults.push(`${locale} ${tab} ${stage ? 'stage ' : ''}${mutator}: "${l.text}" ${Math.round(gap)} over Back`);
          }
          faults.push(...clashes(all, k).map((c) => `${locale} ${tab} ${stage ? 'stage ' : ''}${mutator}: ${c}`));
          page.destroy({ children: true });
        }
      }
    }
    expect(icons).toBeGreaterThan(0);
    expect(faults).toEqual([]);
  });
});
