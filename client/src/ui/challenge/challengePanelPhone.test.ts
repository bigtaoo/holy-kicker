import { DOMAdapter, Text, type Container } from 'pixi.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ChallengeRunReply } from '@hk/protocol';
import { weeklyOf } from '../../../../server/src/challenge';
import { AUDIT_DEFAULTS } from '../../dev/layoutAudit';
import { ENGINE_VERSION } from '../../engineVersion';
import { t } from '../../i18n';
import { installHeadless } from '../../testkit/headless';
import { challengePanel } from './challengePanel';
import type { BoardUi } from './boardUi';
import type { WeeklyView } from './challengeFlow';

// The challenge panel on the shortest frame it gets: a 360x640 phone, whose ad banner takes the foot of the 1080x1920.

const PHONE = { w: 1080, h: 1770 };
const NOW = Date.parse('2026-12-26T09:30:00Z');
/** About the real font's width a character: the headless one is wider and would wrap the rules once more. */
const ADVANCE = 0.48;

beforeAll(() => {
  installHeadless();
  const ctx = DOMAdapter.get().createCanvas(1, 1).getContext('2d') as unknown as { font: string };
  const proto = Object.getPrototypeOf(ctx) as { measureText(this: { font: string }, text: string): { width: number } };
  const real = proto.measureText;
  vi.spyOn(proto, 'measureText').mockImplementation(function(this: { font: string }, text: string) {
    const width = [...text].length * Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 10) * ADVANCE;
    return { ...real.call(this, text), width, actualBoundingBoxRight: width };
  });
});
afterAll(() => void vi.restoreAllMocks());

function weekly(stages: boolean): WeeklyView {
  // ranked, so every line the page can have is there
  const reply = { rank: 3, total: 40 } as ChallengeRunReply;
  return { challenge: weeklyOf(NOW, ENGINE_VERSION, stages), state: 'open', board: '', best: 9, time: null, days: 4, hours: 12, reply,
    invite: null };
}

function texts(c: Container, out: Text[] = []): Text[] {
  if (c instanceof Text) out.push(c);
  for (const k of c.children) texts(k, out);
  return out;
}

describe('the challenge panel on a short phone', () => {
  it.each([['a stage', true], ['the open field', false]])('shows the weekly on %s at full size, its lines clear of each other',
    (_, stages) => {
      const root = challengePanel({
        lobby: { daily: null, weekly: weekly(stages), claim: null, play() {}, board: null, watch: null, take() {} },
        tab: 'weekly',
        icons: new Map(),
        boards: {} as BoardUi,
        choose() {},
        close() {},
        play() {},
      }, PHONE.w, PHONE.h);
      const box = root.children[1];
      expect(48 * box.scale.y).toBeGreaterThanOrEqual(AUDIT_DEFAULTS.minDesignUnits);
      const at = (text: string) => texts(root).find((l) => l.text === text)!.getBounds();
      const inOrder = [t('weekly.rewards'), t('weekly.rank', { rank: 3, total: 40 }), t('weekly.ends', { d: 4, h: 12 }), t('lobby.play'),
        t('common.back')].map(at);
      inOrder.slice(1).forEach((b, i) => expect(b.y).toBeGreaterThanOrEqual(inOrder[i].y + inOrder[i].height - 8));
    });
});
