import { describe, expect, it } from 'vitest';
import {
  burstAt, CEREMONY, ceremonyPlan, coinAt, coinPulseAt, copperAt, copperShownAt, cuesBetween, flipAt, gearNameAt, glowAt, ribbonAt, stampAt,
} from './resultsCeremony';
import { REVEALED } from './resultsReveal';

const won = ceremonyPlan({ stars: 3, record: true, rewardsAt: 0.3, copper: 240, gear: 4 });

describe('ceremonyPlan', () => {
  it('lands the stars one by one, then the ribbon, the coins and the flips', () => {
    expect(won.stars).toHaveLength(3);
    expect(won.stars[1] - won.stars[0]).toBeCloseTo(CEREMONY.starGap);
    expect(won.ribbon).toBeGreaterThan(won.stars[2]);
    expect(won.coins).toHaveLength(CEREMONY.coins);
    expect(won.flips).toHaveLength(4);
    expect(won.flips[0]).toBeGreaterThan(won.coins[0]);
    // the whole ceremony stays short (about 1.2 s from the first star) and inside what a skip jumps to
    expect(won.end - won.stars[0]).toBeLessThanOrEqual(1.2);
    expect(won.end).toBeLessThan(REVEALED);
  });

  it('a lost run with a little copper and no gear has only its coins', () => {
    const lost = ceremonyPlan({ stars: 0, record: false, rewardsAt: 0.45, copper: 3, gear: 0 });
    expect(lost.stars).toEqual([]);
    expect(lost.ribbon).toBeNull();
    expect(lost.coins).toHaveLength(3);
    expect(lost.coins[0]).toBeCloseTo(0.57);
    expect(lost.flips).toEqual([]);
    expect(ceremonyPlan({ stars: 0, record: false, rewardsAt: 0, copper: 0, gear: 0 }).end).toBe(0);
  });

  it('seals a clear or a record once the stars are in, inside the ceremony, with its thump as it lands', () => {
    const sealed = ceremonyPlan({ stars: 2, record: true, seal: true, rewardsAt: 0.3, copper: 0, gear: 0 });
    expect(sealed.seal).toBeGreaterThan(sealed.stars[1]);
    expect(sealed.end).toBeGreaterThan(sealed.seal!);
    expect(sealed.end).toBeLessThan(REVEALED);
    const cues = cuesBetween(sealed, 0, REVEALED);
    expect(cues.filter((c) => c === 'stamp')).toHaveLength(3);
    expect(won.seal).toBeNull();
  });

  it('caps the stars at three and spreads a long haul no further than the cap', () => {
    const p = ceremonyPlan({ stars: 5, record: false, rewardsAt: 0, copper: 10, gear: 20 });
    expect(p.stars).toHaveLength(3);
    expect(p.flips[19] - p.flips[0]).toBeLessThanOrEqual(CEREMONY.flipCap + 1e-9);
  });
});

describe('beats', () => {
  it('a star falls from twice its size, squashes and rests', () => {
    const land = won.stars[0];
    expect(stampAt(0, land)).toEqual({ scale: 2, alpha: 0 });
    const mid = stampAt(land - CEREMONY.stamp / 2, land);
    expect(mid.scale).toBeGreaterThan(1);
    expect(mid.scale).toBeLessThan(2);
    expect(stampAt(land + 0.06, land).scale).toBeLessThan(1);
    expect(stampAt(REVEALED, land)).toEqual({ scale: 1, alpha: 1 });
  });

  it('a burst shows only while it runs', () => {
    expect(burstAt(0.1, 0.2)).toBeNull();
    expect(burstAt(0.2 + CEREMONY.burst / 2, 0.2)).toBeCloseTo(0.5);
    expect(burstAt(REVEALED, 0.2)).toBeNull();
  });

  it('the ribbon unfurls past full and settles; without a record it is just there', () => {
    expect(ribbonAt(0, null)).toBe(1);
    const start = won.ribbon ?? 0;
    expect(ribbonAt(start, start)).toBe(0);
    const peak = Math.max(...[0.5, 0.6, 0.7, 0.8].map((k) => ribbonAt(start + k * CEREMONY.ribbon, start)));
    expect(peak).toBeGreaterThan(1);
    expect(ribbonAt(REVEALED, start)).toBeCloseTo(1);
  });

  it('the copper steps up as each coin lands and ends on the total', () => {
    expect(copperAt(0, won, 240)).toBe(0);
    expect(copperAt(won.coins[0] + CEREMONY.coinFly, won, 240)).toBe(40);
    expect(copperAt(REVEALED, won, 240)).toBe(240);
    // the doubled total steps the same way
    expect(copperAt(REVEALED, won, 480)).toBe(480);
    const none = ceremonyPlan({ stars: 0, record: false, rewardsAt: 0, copper: 0, gear: 0 });
    expect(copperAt(0, none, 0)).toBe(0);
  });

  it('hides the count while the first coin is in the air, so no "+0" waits', () => {
    expect(copperShownAt(won.coins[0], won)).toBe(false);
    expect(copperShownAt(won.coins[0] + CEREMONY.coinFly, won)).toBe(true);
    expect(copperShownAt(REVEALED, won)).toBe(true);
    const none = ceremonyPlan({ stars: 0, record: false, rewardsAt: 0, copper: 0, gear: 0 });
    expect(copperShownAt(0, none)).toBe(true);
  });

  it('brings the gear name in as the first tile shows its face', () => {
    const faced = won.flips[0] + CEREMONY.flip / 2;
    expect(gearNameAt(won.flips[0], won)).toBe(0);
    expect(gearNameAt(faced + 0.06, won)).toBeCloseTo(0.5);
    expect(gearNameAt(REVEALED, won)).toBe(1);
    expect(gearNameAt(0, ceremonyPlan({ stars: 0, record: false, rewardsAt: 0, copper: 0, gear: 0 }))).toBe(1);
  });

  it('a coin flies only between leaving and landing, and its landing swells the icon', () => {
    const d = won.coins[2];
    expect(coinAt(d - 0.01, d)).toBeNull();
    expect(coinAt(d + CEREMONY.coinFly / 2, d)).toBeCloseTo(0.5);
    expect(coinAt(d + CEREMONY.coinFly, d)).toBeNull();
    expect(coinPulseAt(d + CEREMONY.coinFly + 0.01, won)).toBeGreaterThan(1.1);
    expect(coinPulseAt(REVEALED, won)).toBe(1);
  });

  it('a tile narrows on its back, turns to its face and ends full width; its glow flares then rests', () => {
    const s = won.flips[0];
    expect(flipAt(s - 0.1, s)).toEqual({ sx: 1, face: false });
    const back = flipAt(s + CEREMONY.flip * 0.4, s);
    expect(back.face).toBe(false);
    expect(back.sx).toBeLessThan(0.5);
    expect(flipAt(s + CEREMONY.flip * 0.6, s).face).toBe(true);
    expect(flipAt(REVEALED, s)).toEqual({ sx: 1, face: true });
    expect(glowAt(s, s)).toBe(0);
    const flare = s + CEREMONY.flip / 2 + CEREMONY.flare * 0.3;
    expect(glowAt(flare, s)).toBeCloseTo(1);
    expect(glowAt(REVEALED, s)).toBeCloseTo(0.55);
  });
});

describe('cuesBetween', () => {
  it('plays each beat once across small steps', () => {
    const cues: string[] = [];
    for (let a = 0; a < won.end + 0.1; a += 1 / 60) cues.push(...cuesBetween(won, a, a + 1 / 60));
    expect(cues.filter((c) => c === 'stamp')).toHaveLength(3);
    expect(cues.filter((c) => c === 'levelUp')).toHaveLength(1);
    expect(cues.filter((c) => c === 'coin')).toHaveLength(3);
    expect(cues.filter((c) => c === 'deal')).toHaveLength(1);
  });

  it('is silent outside the window it is asked about', () => {
    expect(cuesBetween(won, won.end + 0.01, REVEALED)).toEqual([]);
  });
});
