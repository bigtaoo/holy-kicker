import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN } from './config';
import { MONK_IDS, type MonkId } from './content';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { cardMonk, dealtTo, MONK_CARD, passiveSlots, STOMP } from './monkCards';
import { newMob } from './state';
import { cardPool } from './systems/build';
import { damage } from './systems/combat';
import { stompSystem } from './systems/stomp';

// The monk cards (docs/monk-personality.md): each monk is dealt his own and never another's.

function quiet(monk: MonkId): Engine {
  const e = new Engine({ ...DEFAULT_RUN, waves: 50, monk });
  e.state.mobs.length = 0;
  e.state.players[0].hurtCd = 1e6;
  return e;
}

describe('monk cards', () => {
  it("deals each monk his own card and never another monk's", () => {
    for (const monk of MONK_IDS) {
      const ids = cardPool(quiet(monk).state.players[0]).map((c) => c.id);
      for (const other of MONK_IDS) expect(ids.includes(MONK_CARD[other])).toBe(other === monk);
    }
    expect(cardMonk('stomp')).toBe('fat');
    expect(cardMonk('iron')).toBeNull();
    expect(dealtTo('iron', 'novice')).toBe(true);
    expect(dealtTo('inch', 'novice')).toBe(false);
  });

  it('takes no passive slot: still dealt with four others held, and counted in none', () => {
    const p = quiet('fat').state.players[0];
    p.passives = (['iron', 'legs', 'eye', 'rice'] as const).map((id) => ({ id, level: 1 }));
    const ids = cardPool(p).map((c) => c.id);
    expect(ids).toContain('stomp');
    expect(ids).not.toContain('calm');
    p.passives.push({ id: 'stomp', level: 1 });
    expect(passiveSlots(p.passives)).toBe(4);
  });

  it('stomps on a clock: hurts and shoves what is near, leaves what is far', () => {
    const e = quiet('fat');
    const s = e.state;
    const p = s.players[0];
    s.mobs.push(newMob(p.x + 100, p.y, 1000), newMob(p.x + STOMP.radius + 50, p.y, 1000));
    const events: SimEvent[] = [];
    // without the card he never stomps
    for (let i = 0; i < STOMP.every * 2; i++) stompSystem(s, events);
    expect(s.mobs[0].hp).toBe(1000);
    p.passives.push({ id: 'stomp', level: 1 });
    p.stompIn = STOMP.every;
    for (let i = 0; i < STOMP.every - 1; i++) stompSystem(s, events);
    expect(s.mobs[0].hp).toBe(1000);
    stompSystem(s, events);
    expect(s.mobs[0].hp).toBeLessThan(1000);
    expect(s.mobs[0].x).toBeGreaterThan(p.x + 100);
    expect(s.mobs[1].hp).toBe(1000);
    expect(events.some((ev) => ev.type === 'cast' && ev.kind === 'nova')).toBe(true);
  });

  it('One-Inch Strike makes crits harder; Swift Wind adds damage only while moving', () => {
    // the damage of 40 hits on a mob, with the card at level 5 or without it
    const hit = (monk: MonkId, id: 'inch' | 'wind' | null, moving: boolean): number => {
      const s = quiet(monk).state;
      const p = s.players[0];
      if (id) p.passives.push({ id, level: 5 });
      p.moving = moving;
      let sum = 0;
      for (let k = 0; k < 40; k++) {
        s.mobs.length = 0;
        s.mobs.push(newMob(p.x + 50, p.y, 1e6));
        damage(s, [], 0, p, null);
        sum += 1e6 - s.mobs[0].hp;
      }
      return sum;
    };
    expect(hit('kicker', 'inch', false)).toBeGreaterThan(hit('kicker', null, false));
    expect(hit('novice', 'wind', true)).toBeGreaterThan(hit('novice', null, true));
    expect(hit('novice', 'wind', false)).toBe(hit('novice', null, false));
  });
});
