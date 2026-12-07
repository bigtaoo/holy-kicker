import { describe, expect, it } from 'vitest';
import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { installHeadless } from '../../testkit/headless';
import { BALANCE } from '../../meta/balance';
import { newProgress, type EventDef } from '../../meta/events';
import { newSave } from '../../meta/save';
import { backPanel } from './backPanel';
import { eventCard } from './eventCard';

installHeadless();

// The return gift's panel and the Play tab's event card: what each says, and that they fit.

const FAIR: EventDef = { id: 'lantern2026', template: 'lanterns', from: 20261221, to: 20270104 };
const BOUNTY: EventDef = { id: 'offering1', template: 'bounty', from: 20270201, to: 20270203 };
const L = BALANCE.events.templates.lanterns;
const DAY = 20261215;
/** Noon UTC of yyyymmdd. */
const at = (day: number) => Date.UTC(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100, 12);
const none = { claim: () => undefined, close: () => undefined };

function texts(c: Container): string[] {
  const out: string[] = [];
  const walk = (n: Container) => {
    const s = (n as unknown as { text?: unknown }).text;
    if (typeof s === 'string') out.push(s);
    n.children.forEach((k) => walk(k as Container));
  };
  walk(c);
  return out;
}

describe('the return gift panel', () => {
  it('lights the day waiting, inside a portrait and a landscape frame', () => {
    for (const tier of [0, 1]) {
      const back = { day: DAY, tier, given: 1, giftDay: DAY - 1 };
      const ladder = tier === 1 ? BALANCE.back.long : BALANCE.back.short;
      for (const [w, h] of [[1080, 1920], [2560, 1440]]) {
        const v = backPanel(back, DAY, w, h, new Map(), none);
        const all = texts(v);
        expect(all).toContain(t('back.title'));
        expect(all).toContain(t('back.note', { n: ladder.length }));
        expect(all).toContain(t('gift.claimNow'));
        const b = v.children[1].getBounds();
        expect(b.minX).toBeGreaterThanOrEqual(0);
        expect(b.minY).toBeGreaterThanOrEqual(0);
        expect(b.maxX).toBeLessThanOrEqual(w);
        expect(b.maxY).toBeLessThanOrEqual(h);
      }
    }
  });

  it('says later once the day is claimed', () => {
    const all = texts(backPanel({ day: DAY, tier: 0, given: 1, giftDay: DAY }, DAY, 1080, 1920, new Map(), none));
    expect(all).toContain(t('gift.later'));
    expect(all).not.toContain(t('gift.claimNow'));
  });
});

describe('the event card', () => {
  const open = { open: () => undefined, toast: () => undefined };
  const played = { ...newSave(), firstRunDone: true };

  it('shows nothing before the first run or outside an event', () => {
    expect(eventCard(newSave(), [FAIR], at(20261222), 600, new Map(), open)).toBeNull();
    expect(eventCard(played, [FAIR], at(20261201), 600, new Map(), open)).toBeNull();
  });

  it('counts the lanterns and days while the fair runs, and stays after it only while rewards wait', () => {
    const save = { ...played, event: { ...newProgress(FAIR.id), points: L.steps[0].at } };
    const card = eventCard(save, [FAIR], at(20261222), 600, new Map(), open)!;
    const all = texts(card);
    expect(all).toContain(t('event.lanterns.name'));
    expect(all.some((s) => s.includes(t('event.left', { n: 13 })))).toBe(true);
    expect(card.getBounds().width).toBeLessThanOrEqual(600 + 30);
    expect(texts(eventCard(save, [FAIR], at(20270105), 600, new Map(), open)!)).toContain(t('event.claimShort'));
    const claimed = { ...save, event: { ...save.event, claimed: 1 } };
    expect(eventCard(claimed, [FAIR], at(20270105), 600, new Map(), open)).toBeNull();
  });

  it('says what a bounty pays and taps to its days', () => {
    let toast = '';
    const card = eventCard(played, [BOUNTY], at(20270202), 760, new Map(), { open: () => undefined, toast: (s) => (toast = s) })!;
    const pct = Math.min(BALANCE.events.templates.bounty.percent, BALANCE.events.bountyMax) - 100;
    expect(texts(card)).toContain(t('event.bounty.line', { n: pct }));
    card.emit('pointertap', undefined as never);
    expect(toast).not.toBe('');
  });
});
