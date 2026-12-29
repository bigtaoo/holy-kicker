import { describe, expect, it } from 'vitest';
import { YARD_SIDES, yardGates } from '@hk/engine';
import { yardField } from './arenaWalls';
import { ARCH, FRONT_H, GATE, LAMP, SIDE_W, yardPlan } from './yardPlan';

describe.each([['on a phone', false], ['on a landscape screen', true]] as const)("a yard's walls %s", (_, wide) => {
  const f = yardField(wide);
  const plan = yardPlan(f);

  it('stand outside the field and leave every gate open', () => {
    const top = plan.fronts.filter((w) => w.y < 0);
    const bottom = plan.fronts.filter((w) => w.y > 0);
    expect([top.length, bottom.length, plan.flanks.length]).toEqual([4, 4, 8]);
    for (const w of top) expect(w.y + FRONT_H).toBe(-f.h);
    for (const w of bottom) expect(w.y).toBe(f.h);
    for (const w of plan.flanks) expect(w.x < 0 ? w.x + SIDE_W : w.x).toBe(Math.sign(w.x) * f.w);
    const long = (ws: readonly { w?: number; h?: number }[]) => ws.reduce((sum, w) => sum + (w.w ?? w.h!), 0);
    // from corner to corner, but for three openings
    expect(long(top)).toBeCloseTo(2 * (f.w + SIDE_W) - 3 * f.open, 6);
    expect(long(bottom)).toBeCloseTo(2 * (f.w + SIDE_W) - 3 * f.open, 6);
    expect(long(plan.flanks)).toBeCloseTo(2 * (2 * f.h - 3 * f.open), 6);
    for (const m of plan.mouths) {
      for (const w of plan.fronts) if (Math.abs(m.y) === f.h && w.y > 0 === m.y > 0) expect(m.x > w.x && m.x < w.x + w.w).toBe(false);
      for (const w of plan.flanks) if (Math.abs(m.x) === f.w && w.x > 0 === m.x > 0) expect(m.y > w.y && m.y < w.y + w.h).toBe(false);
    }
  });

  it('light each gate on its own, as the engine numbers them, and into the yard', () => {
    expect(plan.mouths.map((m) => m.gate)).toEqual(yardGates(wide).map((_, i) => i));
    for (const m of plan.mouths) {
      // a picture's down, turned
      const into = { x: -Math.sin(m.turn), y: Math.cos(m.turn) };
      expect(m.x * into.x + m.y * into.y).toBeLessThan(0);
    }
  });

  it('put an archway in every top gate, two posts at every other and one at each corner, the nearest last', () => {
    const lit = (kind: string, side: number) => plan.props.filter((p) => p.kind === kind && Math.floor(p.gate / 3) === side).length;
    expect(YARD_SIDES.map((_, side) => [lit('gate', side), lit('post', side)])).toEqual([[3, 0], [0, 6], [0, 6], [0, 6]]);
    expect(lit('post', -1)).toBe(4);
    for (let i = 1; i < plan.props.length; i++) expect(plan.props[i].y).toBeGreaterThanOrEqual(plan.props[i - 1].y);
  });

  it('hide the cut ends of the wall and not the way through', () => {
    // an archway's opening is inside the gap, its jambs over the gap's ends
    expect(2 * ARCH.half * GATE.w).toBeLessThan(f.open);
    expect(GATE.w).toBeGreaterThan(f.open);
    for (const m of plan.mouths) {
      if (m.turn === 0) continue;
      const row = Math.abs(m.y) === f.h;
      for (const p of plan.props) {
        if (p.kind !== 'post' || (row ? p.y < f.h : Math.sign(p.x) !== Math.sign(m.x))) continue;
        const box = row ? [p.x - LAMP.w / 2, p.x + LAMP.w / 2] : [p.y - LAMP.h, p.y];
        const at = row ? m.x : m.y;
        // at least two thirds of the opening is clear
        expect(box[1] < at - f.open / 3 || box[0] > at + f.open / 3).toBe(true);
      }
    }
  });
});
