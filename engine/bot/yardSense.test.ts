import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN } from '../config';
import { DOORS, type Door, type SignId } from '../doors';
import { Engine } from '../Engine';
import { stageConfig } from '../stage';
import type { SimState } from '../state';
import { toFp } from '../math/fixed';
import { wallLimit } from '../walls';
import { YARD, yardGates } from '../yard';
import { Bot, type BotStyle } from './bot';
import { doorChoice, type DoorHabit, lapGoal, onScreen } from './yardSense';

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

const chosen = (signs: (SignId | 'hall')[], hp: number, habit: DoorHabit, want?: SignId) => {
  const s = open(stage(), signs, hp);
  return s.yard!.stage!.doors.find((d) => d.gate === doorChoice(s, s.players[0], habit, want))?.sign;
};

describe("the bots at a yard's doors", () => {
  it('choose no door while none stands open', () => {
    const s = stage();
    expect(doorChoice(s, s.players[0], 'bold')).toBe(-1);
  });

  it('take the Medicine when hurt, whatever stands beside it', () => {
    for (const habit of ['safe', 'greedy', 'bold'] as const) {
      expect(chosen(['elite', 'medicine'], 59, habit)).toBe('medicine');
      expect(chosen(['medicine', 'sutra'], 30, habit)).toBe('medicine');
      expect(chosen(['medicine', 'sutra'], 60, habit)).toBe('sutra');
    }
  });

  it('take the safe sign as a casual player', () => {
    for (const risky of ['elite', 'stele'] as const)
      for (const safe of ['sutra', 'coin', 'medicine', 'merchant'] as const) expect(chosen([risky, safe], 100, 'safe')).toBe(safe);
  });

  it('take what makes the run strongest as a skilled one: the coin, then the sutra, then the elites, never the stele', () => {
    expect(chosen(['sutra', 'coin'], 100, 'bold')).toBe('coin');
    expect(chosen(['elite', 'sutra'], 100, 'bold')).toBe('sutra');
    for (const other of ['medicine', 'merchant', 'bell', 'blood'] as const) {
      expect(chosen([other, 'elite'], 100, 'bold')).toBe('elite');
      expect(chosen(['stele', other], 100, 'bold')).toBe(other);
    }
  });

  it('put the Coin before the Sutra as a greedy casual one', () => {
    expect(chosen(['sutra', 'coin'], 100, 'safe')).toBe('sutra');
    expect(chosen(['sutra', 'coin'], 100, 'greedy')).toBe('coin');
    expect(chosen(['elite', 'medicine'], 100, 'greedy')).toBe('medicine');
  });

  it('take a sign they are told to want wherever it shows, hurt or not, and their own order elsewhere', () => {
    expect(chosen(['medicine', 'stele'], 20, 'safe', 'stele')).toBe('stele');
    expect(chosen(['medicine', 'sutra'], 100, 'safe', 'stele')).toBe('sutra');
    expect(chosen(['hall'], 100, 'safe', 'stele')).toBe('hall');
  });

  it('walk to the hall by its only door', () => {
    expect(chosen(['hall'], 20, 'safe')).toBe('hall');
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

describe('what the human style plays by', () => {
  it('is its own screen, the camera held at the walls', () => {
    const s = stage();
    const p = s.players[0];
    [p.x, p.y] = [0, toFp(1150)];
    const shown = onScreen(s, p);
    expect(shown({ x: 0, y: p.y })).toBe(true);
    // the camera stops at the wall, so the far side of a square yard is out of a portrait screen to the left only
    expect(shown({ x: toFp(-1100), y: p.y })).toBe(false);
    expect(shown({ x: 0, y: toFp(-1150) })).toBe(false);
  });

  it('decides later than the skilled one, and not on a beat', () => {
    const e = new Engine({ ...DEFAULT_RUN, seed: 5, revives: 0, ...stageConfig(3, 3) });
    const bot = new Bot(0, 'human', 5);
    const turns: number[] = [];
    let last = '';
    while (e.state.tick < 1200 && e.state.outcome === 'playing') {
      const c = bot.command(e.state);
      const way = `${c.moveBrad} ${c.moveMag}`;
      if (way !== last) turns.push(e.state.tick);
      last = way;
      // with no gear he would fall early: it is his turns that count
      e.state.players[0].hp = e.state.players[0].maxHp;
      e.step([c]);
    }
    const gaps = turns.slice(1).map((t, i) => t - turns[i]).filter((g) => g > 0);
    expect(gaps.length).toBeGreaterThan(20);
    expect(new Set(gaps).size).toBeGreaterThan(2);
  });
});
