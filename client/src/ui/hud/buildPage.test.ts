import { Container, Text, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { newPlayer, spellSource, SYNERGY } from '@hk/engine';
import { t } from '../../i18n';
import { installHeadless } from '../../testkit/headless';
import type { IconSheet } from './buildBar';
import { buildPage } from './buildPage';
import { buildReview } from './buildReview';
import { bonusLine, tagName } from './synergyRows';

// The build page's rows, passives and synergies (engine 65): a tag held shows as a chip with its
// count, a lit tier as its bonus line; with nothing lit the page says how tiers light.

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

/** A hero with the guardians' cards: Temple Lions, Wooden Men, Temple Vow and Demon-Quelling (guard 4, kung fu 1, thunder 1). */
function guardian() {
  const p = newPlayer(0, 0, 0);
  p.spells.push({ id: 'lions', level: 3, cd: 0, evolved: false }, { id: 'wooden', level: 5, cd: 0, evolved: true });
  p.passives.push({ id: 'vow', level: 2 }, { id: 'quell', level: 1 });
  p.dealt[spellSource('lions')] = 400;
  p.dealt[spellSource('wooden')] = 600;
  return p;
}

describe('buildPage', () => {
  it('draws the rows, the passives and every tag held with its lit bonus', () => {
    const { view, height } = buildPage(buildReview(guardian()), ICONS);
    const words = texts(view);
    expect(words).toContain(t('build.passives'));
    expect(words).toContain(t('synergy.title'));
    expect(words.some((w) => w.includes(tagName('guard')))).toBe(true);
    expect(words).toContain(bonusLine('guard', 2));
    expect(words).toContain(bonusLine('guard', 1));
    expect(words).not.toContain(t('synergy.hint', { a: SYNERGY.tiers[0], b: SYNERGY.tiers[1] }));
    expect(height).toBeGreaterThan(0);
  });

  it('says how tiers light while no tag has two cards', () => {
    const p = newPlayer(0, 0, 0);
    p.spells.push({ id: 'lanterns', level: 1, cd: 0, evolved: false });
    const words = texts(buildPage(buildReview(p), ICONS).view);
    expect(words).toContain(t('synergy.hint', { a: SYNERGY.tiers[0], b: SYNERGY.tiers[1] }));
  });

  it('draws the rows alone or the passives and synergies alone (the landscape results)', () => {
    const review = buildReview(guardian());
    const rows = texts(buildPage(review, ICONS, 840, 'rows').view);
    expect(rows).toContain(t('build.damage'));
    expect(rows).not.toContain(t('synergy.title'));
    const rest = texts(buildPage(review, ICONS, 840, 'passives').view);
    expect(rest).not.toContain(t('build.damage'));
    expect(rest).toContain(t('synergy.title'));
  });
});
