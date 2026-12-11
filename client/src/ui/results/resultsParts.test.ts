import { describe, expect, it } from 'vitest';
import { Container, Text, Texture } from 'pixi.js';
import { t } from '../../i18n';
import type { Reward } from '../../meta/progress';
import { installHeadless } from '../../testkit/headless';
import { rewardsPart } from './resultsParts';
import { double } from '../../testkit/double';

installHeadless();

// The rewards part headless: the copper chip, and under it the incense altars' share when the run filled any.

const icons = new Map([['copper', Texture.WHITE]]);
const reward = (copper: number, altar: number): Reward => double<Reward>({ copper, offering: 0, altar, drops: [], newcomer: false });

function texts(c: Container): string[] {
  return c.children.flatMap((k) => (k instanceof Text ? [k.text] : k instanceof Container ? texts(k) : []));
}

describe('rewardsPart', () => {
  it('names the altars’ share of the copper, doubled with the rest, and nothing without altars', () => {
    const [plain] = rewardsPart(reward(300, 0), 300, icons, 900);
    expect(texts(plain)).toEqual(['+300']);
    const [lit, high] = rewardsPart(reward(300, 90), 300, icons, 900);
    expect(texts(lit)).toContain(t('results.altar', { n: 90 }));
    const [doubled] = rewardsPart(reward(300, 90), 600, icons, 900);
    expect(texts(doubled)).toContain(t('results.altar', { n: 180 }));
    expect(high).toBeGreaterThan(rewardsPart(reward(300, 0), 300, icons, 900)[1]);
  });
});
