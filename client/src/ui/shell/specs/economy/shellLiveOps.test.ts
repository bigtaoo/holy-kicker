import type { Container } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../../../i18n';
import { BALANCE } from '../../../../meta/balance';
import { dayKey } from '../../../../meta/daily';
import { newProgress } from '../../../../meta/events';
import { buttonNear, doubleTap, lobbyRig, reload, tapAt, words } from '../../../../testkit/lobbyRig';
import type { ShellRig } from '../../../../testkit/testShell';

// The live-ops rails of the lobby (docs/live-ops.md "Live ops"), tapped through: the return gift in
// the welcome gift's place and the lantern fair's card under the chapter card.

const HOUR = 3_600_000;
/** A day of the shipped Lantern Fair (balance.json events.schedule). */
const FAIR_DAY = new Date(2026, 11, 22, 12).getTime();
const L = BALANCE.events.templates.lanterns;

async function takeHaul(rig: ShellRig): Promise<void> {
  await rig.until(() => rig.texts().includes(t('haul.ok')));
  tapAt(rig.app.stage, buttonNear(rig, t('haul.ok'), t('haul.ok')));
  await rig.tick(2);
}

function eventCardOf(rig: ShellRig): Container | null {
  return rig.app.stage.getChildByLabel('event', true);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FAIR_DAY);
});
afterEach(() => vi.useRealTimers());

describe('the return gift, tapped through', { timeout: 30_000 }, () => {
  it('pays one gift of the ladder a day from the rail, then reads tomorrow', async () => {
    const today = dayKey(FAIR_DAY);
    const back = { day: today, tier: 0, given: 0, giftDay: 0 };
    const rig = await lobbyRig({ copper: 0, jade: 0, gifts: BALANCE.welcome.length, giftDay: 0, lastDay: today, back });
    tapAt(rig.app.stage, buttonNear(rig, t('gift.button'), t('gift.button')));
    await rig.tick(2);
    expect(words(rig)).toContain(t('back.title'));
    tapAt(rig.app.stage, buttonNear(rig, t('gift.claimNow'), t('back.title')));
    await rig.tick(2);
    await takeHaul(rig);
    const save = rig.store.load();
    expect(save.back).toEqual({ ...back, given: 1, giftDay: today });
    expect(save.copper).toBe(BALANCE.back.short[0].copper);
    expect(save.jade).toBe(BALANCE.back.short[0].jade);
    // the same day the rail stays dim with tomorrow on it
    const same = await reload(rig);
    expect(words(same)).toContain(t('gift.later'));
    // the next day the second gift waits
    vi.setSystemTime(FAIR_DAY + 24 * HOUR);
    const next = await reload(same);
    expect(words(next)).not.toContain(t('gift.later'));
    expect([...rig.faults, ...same.faults, ...next.faults]).toEqual([]);
  });
});

describe('the lantern fair, tapped through', { timeout: 30_000 }, () => {
  it('opens the fair from its card and pays every step reached once', async () => {
    const event = { ...newProgress('lantern2026'), points: L.steps[1].at };
    const rig = await lobbyRig({ jade: 0, event });
    const card = eventCardOf(rig);
    expect(card).not.toBeNull();
    tapAt(rig.app.stage, card!);
    await rig.tick(2);
    expect(words(rig)).toContain(t('event.lanterns.name'));
    const claim = t('merit.claim', { n: 2 });
    await doubleTap(rig, buttonNear(rig, claim, t('event.lanterns.name')));
    await takeHaul(rig);
    const save = rig.store.load();
    expect(save.event.claimed).toBe(0b11);
    expect(save.jade).toBe((L.steps.slice(0, 2) as { jade?: number }[]).reduce((n, s) => n + (s.jade ?? 0), 0));
    expect(words(rig)).not.toContain(claim);
    // after the fair, with nothing waiting, the card is gone
    vi.setSystemTime(new Date(2027, 0, 10, 12).getTime());
    const after = await reload(rig);
    expect(eventCardOf(after)).toBeNull();
    expect([...rig.faults, ...after.faults]).toEqual([]);
  });
});
