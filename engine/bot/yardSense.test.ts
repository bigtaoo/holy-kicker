import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN } from '../config';
import { DOORS, type Door, type SignId } from '../doors';
import { Engine } from '../Engine';
import { stageConfig } from '../stage';
import type { SimState } from '../state';
import { wallLimit } from '../walls';
import { YARD, yardGates } from '../yard';
import { Bot, type BotStyle } from './bot';
import { doorChoice, lapGoal } from './yardSense';

const stage = (wide = false) => new Engine({ ...DEFAULT_RUN, seed: 5, revives: 0, ...stageConfig(3, 3), ...(wide ? { wide } : {}) }).state;

/** Opens doors under `signs`, left and right, and gives the hero `hp` percent of his health. */
function open(s: SimState, signs: (SignId | 'hall')[], hp = 100): SimState {
  const gates = signs.length > 1 ? DOORS.pair : [DOORS.single];
  s.yard!.pause = 1;
  s.yard!.stage!.doors = gates.map((gate, i): Door => ({ gate, sign: signs[i] }));
  const p = s.players[0];
  p.hp = Math.trunc((p.maxHp * hp) / 100);
  return s;
}

const chosen = (signs: (SignId | 'hall')[], hp: number, bold: boolean) => {
  const s = open(stage(), signs, hp);
  return s.yard!.stage!.doors.find((d) => d.gate === doorChoice(s, s.players[0], bold))?.sign;
};

describe("the bots at a yard's doors", () => {
  it('choose no door while none stands open', () => {
    const s = stage();
    expect(doorChoice(s, s.players[0], true)).toBe(-1);
  });

  it('take the Medicine when hurt, whatever stands beside it', () => {
    for (const bold of [false, true]) {
      expect(chosen(['elite', 'medicine'], 59, bold)).toBe('medicine');
      expect(chosen(['medicine', 'sutra'], 30, bold)).toBe('medicine');
      expect(chosen(['medicine', 'sutra'], 60, bold)).toBe('sutra');
    }
  });

  it('take the safe sign as a casual player', () => {
    for (const risky of ['elite', 'stele'] as const)
      for (const safe of ['sutra', 'coin', 'medicine', 'merchant'] as const) expect(chosen([risky, safe], 100, false)).toBe(safe);
  });

  it('take what makes the run strongest as a skilled one: the coin, then the sutra, then the elites, never the stele', () => {
    expect(chosen(['sutra', 'coin'], 100, true)).toBe('coin');
    expect(chosen(['elite', 'sutra'], 100, true)).toBe('sutra');
    for (const other of ['medicine', 'merchant', 'bell', 'blood'] as const) {
      expect(chosen([other, 'elite'], 100, true)).toBe('elite');
      expect(chosen(['stele', other], 100, true)).toBe(other);
    }
  });

  it('walk to the hall by its only door', () => {
    expect(chosen(['hall'], 20, false)).toBe('hall');
  });

  it('settle on one door for as long as the doors stand open', () => {
    const s = open(stage(), ['medicine', 'coin'], 40);
    const p = s.players[0];
    const bot = new Bot(0, 'casual', 1);
    s.tick = 12;
    const first = bot.command(s);
    p.hp = p.maxHp;
    s.tick = 24;
    expect(bot.command(s)).toMatchObject({ moveMag: first.moveMag, moveBrad: first.moveBrad });
    // the next pair is a new choice: the Coin, on the other side
    s.yard!.stage!.doors = [];
    bot.command(s);
    open(s, ['medicine', 'coin']);
    s.tick = 36;
    expect(bot.command(s).moveBrad).not.toBe(first.moveBrad);
  });

  it('bring every style through, the ones that stand still or camp as well', () => {
    for (const style of ['casual', 'still', 'corner', 'gate', 'circle', 'kite'] as BotStyle[]) {
      const e = new Engine({ ...DEFAULT_RUN, seed: 5, revives: 0, ...stageConfig(3, 3) });
      const s = open(e.state, ['sutra', 'coin']);
      s.mobs.length = 0;
      const bot = new Bot(0, style, 5);
      let through = false;
      for (let i = 0; i < 600 && !through; i++) through = e.step([bot.command(s)]).some((v) => v.type === 'doorTaken');
      expect(through, style).toBe(true);
    }
  });
});

describe('the lap along the walls', () => {
  it('goes round inside the walls of either yard, past every side', () => {
    for (const wide of [false, true]) {
      const s = stage(wide);
      const p = s.players[0];
      const lim = wallLimit(s.config);
      const sides = new Set<number>();
      for (let i = 0; i < 64; i++) {
        const [dx, dy] = lapGoal(s, p, YARD.gateDepth, 4096);
        p.x += dx;
        p.y += dy;
        expect(Math.abs(p.x)).toBeLessThanOrEqual(lim.w - YARD.gateDepth);
        expect(Math.abs(p.y)).toBeLessThanOrEqual(lim.h - YARD.gateDepth);
        for (const g of yardGates(wide)) {
          const along = g.side % 2 === 0 ? Math.abs(p.y - g.y) : Math.abs(p.x - g.x);
          if (along < 2 * YARD.gateDepth) sides.add(g.side);
        }
      }
      expect(sides.size).toBe(4);
    }
  });
});
