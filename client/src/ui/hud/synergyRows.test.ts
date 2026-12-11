import { describe, expect, it } from 'vitest';
import { newPlayer } from '@hk/engine';
import { cardTags, litLines, litToasts, progressText, synergyRows, tierMark, tiersOf } from './synergyRows';

const hero = () => newPlayer(0, 0, 0);

describe('synergyRows', () => {
  it("counts a card's tags as they stand once it is taken and marks the tier it lights", () => {
    const p = hero();
    p.spells.push({ id: 'incense', level: 1, cooldown: 0, evolved: false } as never);
    const [fire, thunder] = cardTags('bomb', p);
    expect(fire).toMatchObject({ tag: 'fire', n: 2, goal: 2, lights: true, tier: 1 });
    expect(thunder).toMatchObject({ tag: 'thunder', n: 1, goal: 2, lights: false });
    expect(progressText(fire)).toBe('2/2');
    // a level step of a spell held adds nothing
    expect(cardTags('incense', p)[0]).toMatchObject({ n: 1, lights: false });
  });

  it('lists the tags held, most first, each out of its next tier, and the bonuses they light', () => {
    const p = hero();
    for (const id of ['incense', 'bomb', 'lanterns', 'oil', 'rice'] as const) {
      if (id === 'oil' || id === 'rice') p.passives.push({ id, level: 1 });
      else p.spells.push({ id, level: 1, cooldown: 0, evolved: false } as never);
    }
    const rows = synergyRows(p);
    expect(rows.map((r) => `${r.tag}${progressText(r)}`)).toEqual(['fire5', 'thunder1/2']);
    const lines = litLines(rows);
    expect(lines.map((l) => l.tag)).toEqual(['fire', 'fire']);
    expect(lines[0].line).toContain('15');
  });

  it('names the tiers II and IV and toasts the ones a pick lights', () => {
    expect([tierMark(1), tierMark(2)]).toEqual(['II', 'IV']);
    const p = newPlayer(0, 0, 0);
    p.spells.push({ id: 'incense', level: 1, cooldown: 0, evolved: false } as never);
    const before = tiersOf(p);
    expect(litToasts(before, p)).toEqual([]);
    p.passives.push({ id: 'oil', level: 1 } as never);
    expect(litToasts(before, p)).toEqual(['Synergy: Fire II']);
  });
});
