import { describe, expect, it } from 'vitest';
import type { Container } from 'pixi.js';
import { addDays } from '@hk/protocol';
import { t } from '../../i18n';
import { installHeadless } from '../../testkit/headless';
import { BALANCE } from '../../meta/balance';
import { newProgress, type EventDef } from '../../meta/events';
import { newSave } from '../../meta/save';
import { eventDaysLine, eventPanel } from './eventPanel';

installHeadless();

const FAIR: EventDef = { id: 'lantern2026', template: 'lanterns', from: 20261221, to: 20270104 };
const L = BALANCE.events.templates.lanterns;
/** Noon UTC of yyyymmdd. */
const at = (day: number) => Date.UTC(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100, 12);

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

describe('the lantern track panel', () => {
  it('counts the days left, then the days left to claim', () => {
    expect(eventDaysLine(FAIR, at(20261221))).toBe(t('event.endsIn', { n: 14 }));
    expect(eventDaysLine(FAIR, at(20270104))).toBe(t('event.lastDay'));
    expect(eventDaysLine(FAIR, at(20270105))).toBe(t('event.claimFor', { n: BALANCE.events.graceDays - 1 }));
    expect(eventDaysLine(FAIR, at(addDays(20270104, BALANCE.events.graceDays)))).toBe(t('event.claimLast'));
  });

  it('offers a claim for every step reached, in a portrait and a landscape frame', () => {
    const save = newSave();
    const p = { ...newProgress(FAIR.id), points: L.steps[2].at, claimed: 1, day: 20261222, today: 40 };
    for (const [w, h] of [[1080, 1920], [2560, 1440]]) {
      const v = eventPanel(save, FAIR, p, at(20261222), w, h, new Map(), { claim: () => undefined, close: () => undefined });
      const all = texts(v);
      expect(all).toContain(t('event.lanterns.name'));
      expect(all).toContain(t('merit.claim', { n: 2 }));
      expect(all).toContain(t('event.today', { n: 40, cap: L.dayCap }));
      // every tile, line and button inside the frame (the box: the backdrop overshoots on purpose)
      const b = v.children[1].getBounds();
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(w);
      expect(b.maxY).toBeLessThanOrEqual(h);
    }
  });

  it('shows the next step while it runs and an end line once it is over', () => {
    const save = newSave();
    const p = { ...newProgress(FAIR.id), points: 10 };
    const running = texts(eventPanel(save, FAIR, p, at(20261222), 1080, 1920, new Map(), { claim: () => undefined, close: () => undefined }));
    expect(running).toContain(t('merit.next', { n: String(L.steps[0].at) }));
    const over = texts(eventPanel(save, FAIR, p, at(20270105), 1080, 1920, new Map(), { claim: () => undefined, close: () => undefined }));
    expect(over).toContain(t('event.over'));
    expect(over).not.toContain(t('event.today', { n: 0, cap: L.dayCap }));
  });
});
