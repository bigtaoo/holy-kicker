import { describe, expect, it } from 'vitest';
import { Container, type Text } from 'pixi.js';
import { newVariety, type Variety } from '@hk/engine';
import { VARIETY } from '@hk/engine/variety';
import { t } from '../../i18n';
import type { UiFrame } from '../layout/uiLayout';
import { installHeadless } from '../../testkit/headless';
import { HudVariety } from './hudVariety';

installHeadless();

// The trial's bar and the curse seals (docs/run-variety.md "How it looks"), headless.

const FRAME: UiFrame = { scale: 1, x: 0, y: 0, w: 1080, h: 1920 };

function texts(node: Container): string[] {
  const out: string[] = [];
  const walk = (n: Container) => {
    if ('text' in n && typeof (n as Text).text === 'string' && n.visible) out.push((n as Text).text);
    for (const c of n.children) walk(c);
  };
  walk(node);
  return out;
}

function setUp(): { hud: HudVariety; bar: Container; seals: Container } {
  const parent = new Container();
  const hud = new HudVariety();
  hud.build(parent, FRAME);
  const [bar, seals] = parent.children as Container[];
  return { hud, bar, seals };
}

const variety = (over: Partial<Variety>): Variety => ({ ...newVariety(), ...over });

describe('HudVariety', () => {
  it('shows nothing on a run without variety or without a trial', () => {
    const { hud, bar, seals } = setUp();
    hud.update(undefined, false, false);
    expect(hud.shown).toBe(false);
    expect(seals.children).toHaveLength(0);
    hud.update(variety({}), false, false);
    expect(bar.visible).toBe(false);
  });

  it("shows a fell trial's name and count, and waits while a boss stands", () => {
    const { hud, bar } = setUp();
    const v = variety({ trial: { kind: 'fell', left: VARIETY.trial.fellTicks / 2, felled: 12, hp: 0 } });
    hud.update(v, false, false);
    expect(hud.shown).toBe(true);
    expect(texts(bar)).toEqual([`12/${VARIETY.trial.kills}`, t('site.trial.fell', { n: VARIETY.trial.kills })]);
    hud.update(v, false, false, 200);
    expect(texts(bar)[0]).toBe('12/200');
    const y = bar.y;
    hud.update(v, false, true);
    expect(bar.y).toBeGreaterThan(y);
    hud.update(v, true, false);
    expect(hud.shown).toBe(false);
  });

  it('shows an unhit trial without a count', () => {
    const { hud, bar } = setUp();
    hud.update(variety({ trial: { kind: 'unhit', left: 30, felled: 0, hp: 100 } }), false, false);
    expect(texts(bar)).toEqual([t('site.trial.unhit')]);
  });

  it('stacks a seal for every curse held', () => {
    const { hud, seals } = setUp();
    hud.update(variety({ curses: [{ id: 'iron', wave: 12 }] }), false, false);
    expect(seals.children).toHaveLength(1);
    const all = ['iron', 'fangs', 'swarm', 'restless', 'wither', 'marked'] as const;
    hud.update(variety({ curses: all.map((id) => ({ id, wave: 32 })) }), false, false);
    expect(seals.children).toHaveLength(6);
    expect(seals.children[5].y).toBeLessThan(seals.children[0].y);
  });
});
