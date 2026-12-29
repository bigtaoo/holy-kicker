import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, MAP_RULES, MARK, type RunConfig } from './config';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { toFp } from './math/fixed';
import { stageConfig } from './stage';
import { markYard } from './systems/yardMark';
import { yardHalf } from './yard';

// The yard behind a door with the map's mark (systems/yardMark.ts).

/** A stage of `chapter` whose first yard has the map's mark, its hero past harm. */
function marked(chapter: number, more: Partial<RunConfig> = {}): Engine {
  const e = new Engine({ ...DEFAULT_RUN, seed: 9, revives: 9, ...stageConfig(chapter, 3), ...more });
  const st = e.state.yard!.stage!;
  st.sign = 'mark';
  markYard(e.state, st);
  return e;
}
/** Plays `n` ticks with the hero kept alive and no level in the way, `at` after each. */
function play(e: Engine, n: number, at: (events: readonly SimEvent[]) => void = () => {}): void {
  for (let i = 0; i < n; i++) {
    for (const p of e.state.players) {
      p.hp = p.maxHp;
      p.xp = 0;
    }
    at(e.step([]));
  }
}

describe("a yard with the map's mark", () => {
  it("has the map's ground, and any other yard none", () => {
    const e = marked(6);
    expect(e.state.ground).toBeDefined();
    e.state.yard!.stage!.sign = 'coin';
    markYard(e.state, e.state.yard!.stage!);
    expect(e.state.ground).toBeUndefined();
  });

  it('map 1: an altar burns in another corner each wave and pays copper when filled', () => {
    const e = marked(6);
    const seen: string[] = [];
    play(e, MARK.altar.at + 1, (ev) => {
      for (const x of ev) if (x.type === 'mapEvent') seen.push(`${x.x},${x.y}`);
    });
    expect(seen).toHaveLength(1);
    const a = e.state.ground!.altar!;
    const [p] = e.state.players;
    const { copper } = e.state.variety!;
    a.t = MAP_RULES.altar.need - 1;
    p.x = a.x;
    p.y = a.y;
    play(e, 2);
    expect(e.state.ground!.altars).toBe(1);
    expect(e.state.variety!.copper).toBeGreaterThan(copper);
  });

  it('map 2: bubbles come in at the walls and drift inward', () => {
    const e = marked(7);
    play(e, 1);
    const [q] = e.state.ground!.props;
    const half = yardHalf(false);
    expect(Math.abs(q.x) === half.w || Math.abs(q.y) === half.h).toBe(true);
    const far = Math.abs(q.x) + Math.abs(q.y);
    play(e, 60);
    expect(Math.abs(q.x) + Math.abs(q.y)).toBeLessThan(far);
    play(e, 900, () => expect(e.state.ground!.props.length).toBeLessThanOrEqual(MARK.bubble.max));
  });

  it('map 3: the pillars stand from the start, and a broken one comes back after a while', () => {
    const e = marked(8);
    // off the middle one's place, where the run starts
    e.state.players[0].y = toFp(900);
    play(e, 1);
    const g = e.state.ground!;
    expect(g.props).toHaveLength(MARK.pillar.spots.length);
    g.props[0].hp = 0;
    play(e, 2);
    expect(g.props).toHaveLength(MARK.pillar.spots.length - 1);
    play(e, MARK.pillar.every + 1);
    expect(g.props).toHaveLength(MARK.pillar.spots.length);
  });

  it('map 4: soldiers march across from one gate to the other side', () => {
    const e = marked(9);
    play(e, MARK.soldiers.at + 1);
    const [h] = e.state.ground!.hazards;
    expect(h.kind).toBe('soldiers');
    const half = yardHalf(false);
    // the column's tail comes in at one wall and is past the other as it goes
    let last = { x: 0, y: 0 };
    play(e, h.life - 2, () => {
      last = { x: h.x, y: h.y };
    });
    const along = h.dx !== 0 ? last.x * Math.sign(h.dx) : last.y * Math.sign(h.dy);
    expect(along).toBeGreaterThan((h.dx !== 0 ? half.w : half.h) * 0.9);
  });

  it('map 5: vents erupt in turn', () => {
    const e = marked(10);
    let bursts = 0;
    play(e, MAP_RULES.vent.beat * 2, (ev) => {
      for (const x of ev) if (x.type === 'burst' && x.kind === 'vent') bursts++;
    });
    expect(e.state.ground!.props).toHaveLength(MARK.vent.spots.length);
    expect(bursts).toBeGreaterThanOrEqual(MARK.vent.spots.length);
  });
});
