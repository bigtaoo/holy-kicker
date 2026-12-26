import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from './config';
import { Engine } from './Engine';
import { clearLine, FAR, flowTo, wayFrom } from './flow';
import { CELL, cellAt, cellX, cellY, keepOut, layTerrain, solidAt } from './terrain';
import { hashState } from './hash';
import { toFp } from './math/fixed';
import { CLEAR, clearOf, gaitOf, terrainOf, plansFor, waysOf } from './obstacles';
import { PLANS } from './plans';
import { stageConfig } from './stage';
import type { Body } from './state';

// Stones and ponds in a stage's yards (ground.ts, flow.ts, obstacles.ts).

const run = (chapter: number, stage: number, more: Partial<RunConfig> = {}): RunConfig => ({ ...DEFAULT_RUN, seed: 5, revives: 0,
  ...stageConfig(chapter, stage), ...more });
const body = (x: number, y: number): Body => ({ x: toFp(x), y: toFp(y), px: toFp(x), py: toFp(y) });

/** One block of 5 by 4 cells in the middle of the portrait yard, and a pond of the same size. */
const ring = layTerrain([{ kind: 'wall', x: 50, y: 50, w: 6, h: 4 }], false, false);
const pond = layTerrain([{ kind: 'pond', x: 50, y: 50, w: 6, h: 4 }], false, false);

describe('ground', () => {
  it('lays a piece on whole cells, the block over the very cells it fills', () => {
    const [b] = ring.blocks;
    expect([ring.cols, ring.rows]).toEqual([30, 30]);
    expect(ring.cells.reduce((n, v) => n + (v ? 1 : 0), 0)).toBe(24);
    for (let i = 0; i < ring.cells.length; i++) {
      const inside = Math.abs(cellX(ring, i) - b.x) < b.w && Math.abs(cellY(ring, i) - b.y) < b.h;
      expect(ring.cells[i] !== 0).toBe(inside);
      expect(cellAt(ring, cellX(ring, i), cellY(ring, i))).toBe(i);
    }
  });

  it('mirrors left to right', () => {
    const piece = [{ kind: 'pillar' as const, x: 30, y: 40, w: 2, h: 2 }];
    const [[a], [b]] = [false, true].map((m) => layTerrain(piece, true, m).blocks);
    expect([b.x, b.y]).toEqual([-a.x, a.y]);
  });

  it('pushes a body out by the shortest way, and a flyer only out of stone', () => {
    const [b] = ring.blocks;
    const walker = { x: b.x + b.w - toFp(10), y: b.y, px: 0, py: 0 };
    expect(keepOut(ring, walker, CLEAR.mob, false)).toBe(true);
    expect([walker.x, walker.y]).toEqual([b.x + b.w + CLEAR.mob, b.y]);
    expect(keepOut(ring, walker, CLEAR.mob, false)).toBe(false);
    const over = { x: b.x, y: b.y, px: 0, py: 0 };
    expect(keepOut(pond, over, CLEAR.mob, true)).toBe(false);
    expect(keepOut(pond, over, CLEAR.mob, false)).toBe(true);
    expect(solidAt(pond, b.x, b.y, true)).toBe(false);
    expect(solidAt(ring, b.x, b.y, true)).toBe(true);
  });
});

describe('the way round', () => {
  it('leads from every free cell to the goal, never through a stone or across its corner', () => {
    const goal = cellAt(ring, 0, toFp(600));
    const f = flowTo(ring, [goal], false);
    for (let i = 0; i < ring.cells.length; i++) {
      if (ring.cells[i]) {
        expect(f.steps[i]).toBe(FAR);
        continue;
      }
      let at = i;
      for (let n = 0; at !== goal && n < 40; n++) {
        const next = wayFrom(f, at);
        expect(f.steps[next]).toBeLessThan(f.steps[at]);
        at = next;
      }
      expect(at).toBe(goal);
    }
  });

  it('is short: past the block, not round the yard', () => {
    const goal = cellAt(ring, 0, toFp(600));
    const f = flowTo(ring, [goal], false);
    // 15 cells straight down cost 75; round half the block about 20 more
    expect(f.steps[cellAt(ring, 0, -toFp(600))]).toBeLessThan(75 + 20);
  });

  it('sees straight past a block and not through it, over a pond only for who flies', () => {
    const [a, b] = [body(0, -600), body(0, 600)];
    expect(clearLine(ring, a.x, a.y, b.x, b.y, false)).toBe(false);
    expect(clearLine(ring, a.x, a.y, b.x, b.y, true)).toBe(false);
    expect(clearLine(pond, a.x, a.y, b.x, b.y, true)).toBe(true);
    expect(clearLine(ring, a.x - toFp(500), a.y, b.x - toFp(500), b.y, false)).toBe(true);
  });

  it('gives the same field whatever was asked before', () => {
    const goals = [[5], [250], [5, 250]].map((g) => Array.from(flowTo(ring, g, false).steps));
    for (let i = 0; i < 20; i++) flowTo(pond, [i], i % 2 === 0);
    expect([[5], [250], [5, 250]].map((g) => Array.from(flowTo(ring, g, false).steps))).toEqual(goals);
  });
});

describe('plots', () => {
  it('stand in yards 2 to 4 from stage 1-3 on, never in a run without stages', () => {
    for (const c of [run(1, 1), run(1, 2), { ...DEFAULT_RUN, chapter: 8 }, { ...DEFAULT_RUN, yard: 'five' as const }])
      for (let n = 1; n <= 5; n++) expect(plansFor(c, n)).toEqual([]);
    for (const [ch, st] of [[1, 3], [2, 1], [20, 5]]) {
      expect(plansFor(run(ch, st), 1)).toEqual([]);
      expect(plansFor(run(ch, st), 5)).toEqual([]);
      for (let n = 2; n <= 4; n++) expect(plansFor(run(ch, st), n).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('are made of the plan asked for', () => {
    const s = new Engine(run(8, 3, { plan: 'ring' })).state;
    expect(PLANS[s.yard!.plot!.plan].id).toBe('ring');
    expect(terrainOf(s)!.blocks).toHaveLength(1);
    expect(terrainOf(new Engine(run(8, 3)).state)).toBeNull();
  });
});

describe('a yard with stones', () => {
  it('keeps heroes and walkers out of them and plays the same twice', () => {
    const play = (check: boolean): number => {
      const e = new Engine(run(8, 3, { plan: 'fourPosts' }));
      const s = e.state;
      for (let t = 0; t < 900 && s.outcome === 'playing'; t++) {
        e.step([{ owner: 0, tick: t + 1, moveBrad: (t * 300) & 65535, moveMag: 1000 }]);
        const g = terrainOf(s)!;
        if (!check || t % 10) continue;
        for (const p of s.players) expect(solidAt(g, p.x, p.y, false)).toBe(false);
        for (const m of s.mobs) if (gaitOf(m.kind) === 'walk') expect(solidAt(g, m.x, m.y, false), m.kind).toBe(false);
      }
      expect(s.mobs.length).toBeGreaterThan(20);
      return hashState(s);
    };
    expect(play(true)).toBe(play(false));
  });

  it('sends a walker round a stone and a ghost through it', () => {
    const e = new Engine(run(8, 3, { plan: 'ring' }));
    const s = e.state;
    const [b] = terrainOf(s)!.blocks;
    const p = s.players[0];
    p.x = b.x;
    p.y = b.y + b.h + CELL * 3;
    const from = { x: b.x, y: b.y - b.h - CELL * 3, px: 0, py: 0 };
    const way = waysOf(s)!;
    expect(way(from, p, 'ghost')).toBeNull();
    expect(way({ ...from, y: p.y + CELL * 2 }, p, 'walk')).toBeNull();
    const at = { ...from };
    for (let i = 0; i < 20; i++) {
      const next = way(at, p, 'walk');
      if (!next) break;
      expect(clearLine(terrainOf(s)!, at.x, at.y, next.x, next.y, false)).toBe(true);
      Object.assign(at, { x: next.x, y: next.y });
    }
    expect(way(at, p, 'walk')).toBeNull();
    clearOf(s, p, CLEAR.hero);
  });
});
