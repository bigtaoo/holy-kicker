import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN } from '../config';
import { EVOLVE_PAIR, type Card, type SpellId } from '../content';
import { Engine } from '../Engine';
import { toFp } from '../math/fixed';
import { stageConfig } from '../stage';
import type { Gem, Mob, SimState } from '../state';
import { wallLimit } from '../walls';
import { Bot, type BotStyle } from './bot';
import { planWant, roam } from './stagePlay';

/** Chapter 3's third stage with an empty yard, the hero at (x, y) and mobs and gems at the points given from him. */
function yard(at: [number, number], mobs: [number, number][] = [], gems: [number, number][] = []): SimState {
  const s = new Engine({ ...DEFAULT_RUN, seed: 5, revives: 0, ...stageConfig(3, 3) }).state;
  const p = s.players[0];
  [p.x, p.y] = at;
  p.hurtCd = 0;
  s.mobs = mobs.map(([x, y], i) =>
    ({
      id: 900 + i,
      x: p.x + toFp(x),
      y: p.y + toFp(y),
      kind: 'chaser',
      hp: 50,
      stun: 0,
      t: 0,
      haste: 0,
      lag: 0,
      gap: 0,
      vx: 0,
      vy: 0,
      ate: 0,
      shock: 0,
    }) as unknown as Mob
  );
  s.gems = gems.map(([x, y], i) =>
    ({
      id: 950 + i,
      x: p.x + toFp(x),
      y: p.y + toFp(y),
      vx: 0,
      vy: 0,
      value: 1,
      tier: 0,
      age: 0,
      flying: false,
      cell: 0,
    }) as unknown as Gem
  );
  return s;
}
const way = (s: SimState) => roam(s, s.players[0], null, -1).way;

describe('the way a skilled player runs in a stage', () => {
  it('leads out through the open side of a ring closing in, not into the mobs', () => {
    const ring: [number, number][] = [];
    for (let deg = 75; deg <= 285; deg += 15) {
      const a = (deg * Math.PI) / 180;
      ring.push([Math.round(Math.cos(a) * 260), Math.round(Math.sin(a) * 260)]);
    }
    const [dx, dy] = way(yard([0, 0], ring));
    expect(dx).toBeGreaterThan(0);
    expect(Math.abs(dy)).toBeLessThan(dx);
  });

  it('leads away from the wall, though the mobs come from the open side', () => {
    const lim = wallLimit(yard([0, 0]).config);
    const [dx] = way(yard([lim.w, 0], [[-500, -60], [-500, 0], [-500, 60]]));
    expect(dx).toBeLessThan(0);
  });

  it('goes to the mobs that are out of reach', () => {
    const [dx] = way(yard([0, 0], [[-700, 0], [-720, 80], [-720, -80]]));
    expect(dx).toBeLessThan(0);
  });

  it('goes through the gems when nothing presses', () => {
    const [, dy] = way(yard([0, 0], [], [[0, 300], [20, 320], [-20, 280]]));
    expect(dy).toBeGreaterThan(0);
  });

  it('keeps on its last way when another is no better', () => {
    const s = yard([0, 0]);
    for (const last of [3, 12]) expect(roam(s, s.players[0], null, last).dir).toBe(last);
  });
});

describe('the cards a skilled player plans for', () => {
  const card = (kind: Card['kind'], id: string) => ({ kind, id, level: 1 }) as unknown as Card;

  it('are the levels of a deep spell and the pair its evolution needs', () => {
    const s = yard([0, 0]);
    const p = s.players[0];
    p.spells = [{ id: 'cymbal', level: 4 }, { id: 'lotus', level: 1 }] as typeof p.spells;
    p.passives = [];
    expect(planWant(p, card('spell', 'cymbal'))).toBeGreaterThan(planWant(p, card('spell', 'lotus')));
    expect(planWant(p, card('spell', 'talisman'))).toBe(0);
    const pair = (id: SpellId) => planWant(p, card('passive', EVOLVE_PAIR[id]));
    expect(pair('cymbal')).toBeGreaterThan(pair('lotus'));
    expect(pair('lotus')).toBeGreaterThan(pair('talisman'));
    p.passives = [{ id: EVOLVE_PAIR.cymbal, level: 1 }];
    expect(pair('cymbal')).toBe(0);
  });

  it('are picked alike whatever the seed, where a casual player leaves some to chance', () => {
    const s = yard([0, 0]);
    const p = s.players[0];
    p.spells = [{ id: 'cymbal', level: 3 }, { id: 'lotus', level: 1 }] as typeof p.spells;
    p.offer = [card('spell', 'lotus'), card('spell', 'cymbal'), card('spell', 'bolt')];
    const picks = (style: BotStyle) => new Set([...Array(12).keys()].map((seed) => new Bot(0, style, seed).command(s).pick));
    expect(picks('skilled').size).toBe(1);
    expect(picks('casual').size).toBeGreaterThan(1);
  });
});
