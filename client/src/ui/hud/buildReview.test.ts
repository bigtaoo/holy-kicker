import { describe, expect, it } from 'vitest';
import { newPlayer, SOURCES, spellSource } from '@hk/engine';
import { buildReview } from './buildReview';

const at = (name: (typeof SOURCES)[number]) => SOURCES.indexOf(name);

describe('build review', () => {
  it('lists the relic and every spell held, a quiet one included, most damage first', () => {
    const p = newPlayer(0, 0, 0);
    p.spells.push({ id: 'bolt', level: 3, cd: 0, evolved: false }, { id: 'palm', level: 5, cd: 0, evolved: true });
    p.passives.push({ id: 'iron', level: 2 });
    p.dealt[at('relic')] = 300;
    p.dealt[spellSource('palm')] = 700;
    p.kills[spellSource('palm')] = 9;
    p.kills[at('relic')] = 4;
    const r = buildReview(p);
    expect(r.rows.map((x) => x.id)).toEqual(['palm', 'ball', 'bolt']);
    expect(r.rows[0]).toMatchObject({ kind: 'spell', level: 5, evolved: true, share: 70, kills: 9 });
    expect(r.rows[1]).toMatchObject({ kind: 'relic', level: 1, evolved: false, share: 30, kills: 4 });
    expect(r.rows[2]).toMatchObject({ dealt: 0, share: 0, kills: 0 });
    expect(r.passives).toEqual([{ id: 'iron', level: 2 }]);
    expect(r).toMatchObject({ total: 1000, kills: 13 });
  });

  it('shows the monk, the kick and the rest only once they dealt or felled something', () => {
    const p = newPlayer(0, 0, 0, undefined, 0, 'ball', {}, 'fat');
    expect(buildReview(p).rows.map((x) => x.kind)).toEqual(['relic']);
    p.dealt[at('monk')] = 10;
    p.kills[at('other')] = 1;
    const rows = buildReview(p).rows;
    expect(rows.map((x) => x.kind)).toEqual(['monk', 'other', 'relic']);
    expect(rows[0]).toMatchObject({ id: 'fat', level: 0, share: 100 });
  });

  it('gives the map its own row once its hazards or props felled something', () => {
    const p = newPlayer(0, 0, 0);
    p.dealt[at('relic')] = 75;
    p.dealt[at('map')] = 25;
    p.kills[at('map')] = 3;
    const rows = buildReview(p).rows;
    expect(rows.map((x) => x.kind)).toEqual(['relic', 'map']);
    expect(rows[1]).toMatchObject({ id: null, share: 25, kills: 3 });
  });

  it('rounds the shares so they add up to 100', () => {
    const p = newPlayer(0, 0, 0);
    p.spells.push({ id: 'bolt', level: 1, cd: 0, evolved: false }, { id: 'halo', level: 1, cd: 0, evolved: false });
    p.dealt[at('relic')] = 1;
    p.dealt[spellSource('bolt')] = 1;
    p.dealt[spellSource('halo')] = 1;
    const shares = buildReview(p).rows.map((x) => x.share);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
    expect([...shares].sort()).toEqual([33, 33, 34]);
  });

  it('gives no shares before any damage', () => {
    const r = buildReview(newPlayer(0, 0, 0));
    expect(r.total).toBe(0);
    expect(r.rows[0].share).toBe(0);
  });
});
