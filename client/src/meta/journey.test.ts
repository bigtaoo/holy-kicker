import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { journey, type JourneyPlan } from './journey';
import { newSave } from './save';

// short runs: the bot's whole day (lobby, runs, trial, dye shop, ledger) in a few seconds
const PLAN: JourneyPlan = { style: 'casual', runsPerSession: 1, ads: true, days: 1, seed: 1, lobby: true, stars: 1, waves: 3 };

describe('the journey bot', () => {
  it('plays the season trial, a run and the dye shop once chapter 20 is cleared, and keeps the ledger', () => {
    const from = { ...newSave(), cleared: BALANCE.chapters, copper: 1_000_000, jade: 5_000 };
    const lines: string[] = [];
    const j = journey({ ...PLAN, from }, (line) => lines.push(line));
    expect(j.days).toHaveLength(1);
    const day = j.days[0];
    // 5 000 jade of targeted chests, each on the item furthest behind, fills the gear in the day, and the shop closes the chest then
    expect(day).toMatchObject({ day: 1, gearFull: true });
    // (the jade dyes below may spend it to the last piece, never past it)
    expect(day.jade).toBeGreaterThanOrEqual(0);
    // the kicker's three cloth dyes for 300 000 copper, then jade ones cheapest first
    expect(day.dyes).toBeGreaterThanOrEqual(3);
    expect(day.copper).toBeLessThan(1_000_000);
    expect(day.jade).toBeLessThan(5_000);
    expect(day.copperIn).toBeGreaterThan(0);
    expect(lines.some((l) => l.startsWith('day 1:') && l.includes('dyes'))).toBe(true);
    // the copper the dyes leave lights offering lamps (training waits on the level, not the copper)
    expect(day.lamps).toBeGreaterThan(0);
  });

  it("plays as the plan's monk, owned from the start", () => {
    const from = { ...newSave(), cleared: BALANCE.chapters, copper: 1_000_000, jade: 5_000 };
    const fat = journey({ ...PLAN, monk: 'fat', from });
    const kicker = journey({ ...PLAN, from });
    // the fat monk's own dyes go on sale to a journey that plays him
    expect(fat.days[0].dyes).toBeGreaterThan(kicker.days[0].dyes);
  });
});
