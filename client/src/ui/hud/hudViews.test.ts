import { afterEach, describe, expect, it, vi } from 'vitest';
import { Container, Graphics, Texture, type Text } from 'pixi.js';
import { t } from '../../i18n';
import { BuildBar } from './buildBar';
import type { BuildSlot } from './buildSlots';
import { PAPER_CARDS, cardBands, cardSheen } from '../cards/cardDress';
import { HudBanner } from './hudBanner';
import { HudColumn } from './hudColumn';
import { bump, goldBurst } from './hudFx';
import { SHEEN_SWEEP } from './hudMotion';
import { HudXp } from './hudXp';
import { setMotionInstant } from '../motion/policy';
import { COLORS } from '../widgets/colors';
import type { StoryLine } from './story';
import type { UiFrame } from '../layout/uiLayout';
import { installHeadless } from '../../testkit/headless';
import { double } from '../../testkit/double';

installHeadless();

// The run HUD's motion views headless (hudMotion.ts holds their timelines): what each leaves on
// screen and when it goes. Tests run with motion instant; a few turn it on to see the moving parts.

const FRAME: UiFrame = { scale: 1, x: 0, y: 0, w: 1080, h: 1920 };
const STORY = double<StoryLine>({ who: 'story.monk', say: 'story.a2.open' });

function texts(node: Container): string[] {
  const out: string[] = [];
  const walk = (n: Container) => {
    if ('text' in n && typeof (n as Text).text === 'string') out.push((n as Text).text);
    for (const c of n.children) walk(c);
  };
  walk(node);
  return out;
}

afterEach(() => setMotionInstant(true));

describe('HudBanner', () => {
  it('announces a boss wave with its plate at the edge, both going in time', () => {
    const fx = new Container();
    const overlay = new Container();
    const b = new HudBanner(fx);
    b.draw(overlay, FRAME);
    b.announce(20, 'boss', STORY, null, false, false);
    expect(b.up).toBe(true);
    expect(texts(overlay)).toContain(t('run.waveStart', { wave: 20 }));
    // the plate sits at the right edge, its text right-aligned into the frame
    expect(texts(fx)).toContain(t('run.boss'));
    expect(fx.children[0].x).toBe(FRAME.w);
    b.update(1.3, false, false);
    expect(fx.children).toHaveLength(0);
    b.update(5, false, false);
    expect(b.up).toBe(false);
    expect(overlay.children).toHaveLength(0);
  });

  it("takes the boss bar's place on a landscape frame only, until its lines fade", () => {
    const b = new HudBanner(new Container());
    b.draw(new Container(), FRAME);
    b.announce(20, 'boss', null, null, false, false);
    expect(b.overBar).toBe(false);
    b.draw(new Container(), { ...FRAME, w: 2560, h: 1440 });
    expect(b.overBar).toBe(true);
    // unseen behind the cards, it takes nothing
    b.update(0, true, false);
    expect(b.overBar).toBe(false);
    b.update(1.6, false, false);
    expect(b.up).toBe(true);
    expect(b.overBar).toBe(false);
    // a story line alone stands under the monk, clear of the bar
    b.speak(STORY);
    expect(b.overBar).toBe(false);
  });

  it('slides the plate in and out when motion plays', () => {
    setMotionInstant(false);
    const fx = new Container();
    const b = new HudBanner(fx);
    b.draw(new Container(), FRAME);
    b.announce(20, 'boss', null, null, false, false);
    const plate = fx.children[0];
    expect(plate.x).toBeGreaterThan(FRAME.w);
    b.update(0.5, false, false);
    expect(plate.x).toBe(FRAME.w);
    b.update(0.6, false, false);
    expect(plate.x).toBeGreaterThan(FRAME.w);
  });

  it('waits out the cards and a panel unseen, and says a line or a story', () => {
    const overlay = new Container();
    const b = new HudBanner(new Container());
    b.draw(null, FRAME);
    b.say('Hello');
    b.update(10, true, true);
    expect(b.up).toBe(true);
    b.draw(overlay, FRAME);
    expect(texts(overlay)).toContain('Hello');
    b.speak(STORY);
    expect(overlay.children).toHaveLength(1);
    b.update(10, false, false);
    expect(b.up).toBe(false);
  });

  it('keeps a banner drawn while held (a picked card going) hidden, its slam waiting', () => {
    const overlay = new Container();
    const b = new HudBanner(new Container());
    b.draw(overlay, FRAME);
    b.update(0, true, false);
    b.say('Learned');
    const box = overlay.children[0];
    expect(box.visible).toBe(false);
    b.update(5, true, false);
    expect(b.up).toBe(true);
    b.update(0.1, false, false);
    expect(box.visible).toBe(true);
  });

  it('stamps an elite down with rays, hidden under a panel, gone after a while', () => {
    setMotionInstant(false);
    const fx = new Container();
    const b = new HudBanner(fx);
    b.stamp('nothing yet'); // no frame drawn: nothing to stamp on
    expect(fx.children).toHaveLength(0);
    b.draw(null, FRAME);
    b.stamp(t('run.eliteDown'));
    expect(texts(fx)).toContain(t('run.eliteDown'));
    const stamp = fx.children[0];
    expect(stamp.scale.x).toBeGreaterThan(1);
    b.update(0.3, false, true);
    expect(stamp.visible).toBe(false);
    expect(stamp.scale.x).toBeCloseTo(1);
    b.update(2, false, false);
    expect(fx.children).toHaveLength(0);
    b.stamp(t('run.eliteDown'));
    b.relayout();
    expect(fx.children).toHaveLength(0);
  });
});

describe('HudXp', () => {
  it('shows the level and pops it on a level up', () => {
    const xp = new HudXp();
    const view = xp.build(1080);
    xp.set(1, 0.5);
    expect(texts(view)).toContain(t('run.level', { level: 1 }));
    xp.set(2, 0.1);
    expect(texts(view)).toContain(t('run.level', { level: 2 }));
    // a rebuild keeps what it showed
    expect(texts(xp.build(2560))).toContain(t('run.level', { level: 2 }));
  });

  it('celebrates a level up only between two real readings, not on the first after a build', () => {
    setMotionInstant(false);
    const xp = new HudXp();
    let view = xp.build(1080);
    const level = () => view.children.find((c) => (c as Text).text === t('run.level', { level: xp['level'] })) as Text;
    xp.set(3, 0.2); // a resumed run's first reading: no level gained
    expect(level().onRender).toBeFalsy();
    view = xp.build(1080); // a relayout redraws what it held
    xp.set(4, 0.1);
    expect(level().onRender).toBeTruthy(); // the label pops
  });

  it('throws a spark off the bar for a gem when motion plays, at most one a moment', () => {
    const xp = new HudXp();
    const view = xp.build(1080);
    const lit = () => view.children.filter((c) => c instanceof Graphics && c.visible && c.width < 30).length;
    xp.spark(0);
    expect(lit()).toBe(0); // instant: no sparks
    setMotionInstant(false);
    xp.set(1, 0.5);
    xp.spark(0);
    xp.spark(1);
    expect(lit()).toBe(1);
    xp.update(0.1);
    xp.spark(2);
    expect(lit()).toBe(2);
    xp.update(1);
    expect(lit()).toBe(0);
  });
});

describe('hudFx and cardDress', () => {
  it('bursts and bumps, ending where they started', () => {
    const parent = new Container();
    goldBurst(parent, 10, 20, 50);
    expect(parent.children).toHaveLength(0); // instant: the burst is over at once
    const node = new Container();
    node.scale.set(2);
    bump(node);
    expect(node.scale.x).toBeCloseTo(2);
  });

  it('dresses a card: its bands and a sheen that sweeps and rests', () => {
    expect(cardBands(0x336699, 960, 330, -200, -100).width).toBeGreaterThan(200);
    const sheen = cardSheen(960, 330);
    sheen.update(SHEEN_SWEEP * 0.4);
    expect(sheen.view.width).toBeGreaterThan(0);
    sheen.update(SHEEN_SWEEP + 0.5);
    expect(sheen.view.width).toBe(0);
    sheen.update(null);
    expect(sheen.view.width).toBe(0);
  });
});

describe('BuildBar', () => {
  const icons = new Map([['bell', Texture.WHITE], ['fish', Texture.WHITE]]);
  const slot = (o: Partial<BuildSlot>): BuildSlot => ({ kind: 'spell', icon: null, level: 0, state: 'empty', needs: null, ...o });
  const empty = [slot({ kind: 'relic' }), slot({}), slot({}), slot({ kind: 'passive' })];
  const at = (level: number, state: string,
    needs: string | null = null) => [empty[0], slot({ icon: 'bell', level, state: state as never, needs: needs as never }), empty[2],
    empty[3]];

  it('holds a picked item back until its icon lands, then shows it', () => {
    const bar = new BuildBar(icons);
    bar.draw(empty);
    const to = bar.target('spell', 'bell');
    expect(to).not.toBeNull();
    expect(bar.target(null, 'nothing')).toBeNull();
    bar.expect('bell');
    bar.draw(at(1, 'normal'));
    // still the empty slot: the change waits for the icon
    expect(bar.target(null, 'bell')).toBeNull();
    bar.land();
    expect(bar.target(null, 'bell')).toEqual(to);
  });

  it('pops a landed new item in to its full size, even when its frames come slow', () => {
    setMotionInstant(false);
    let ms = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => ms);
    try {
      const bar = new BuildBar(icons);
      bar.draw(empty);
      bar.expect('bell');
      bar.draw(at(1, 'normal'));
      bar.land();
      const badge = bar.view.children[1];
      expect(badge.scale.x).toBeLessThan(1);
      // 0.1 s frames, the step cap: the pop and a bump on top would both end on the third
      for (let i = 0; i < 5; i++) {
        ms += 100;
        badge.onRender?.(null as never);
      }
      expect(badge.scale.x).toBeCloseTo(1);
    } finally {
      clock.mockRestore();
    }
  });

  it('lets a held change go if the icon never lands, and levels, readies and evolves a slot', () => {
    const bar = new BuildBar(icons);
    bar.draw(empty);
    bar.expect('bell');
    bar.draw(at(1, 'normal'));
    bar.update(2);
    expect(bar.target(null, 'bell')).not.toBeNull();
    const kids = bar.view.children.length;
    bar.draw(at(5, 'ready', 'fish'));
    bar.update(0.1);
    bar.draw(at(5, 'evolved'));
    // the evolution's burst is over at once under instant: the strip keeps its slots
    expect(bar.view.children.length).toBe(kids);
    bar.setCharges([{ share: 0.5, secs: 3 }, null]);
  });
});

describe('HudColumn in a yard', () => {
  const column = (yards: number, stage = false) => {
    const col = new HudColumn(20, false);
    const view = new Container();
    col.layout(view, 300);
    col.setWave(6);
    col.setNextChest(10);
    const goalY = view.children[3].y;
    col.setYard(2, yards, 0, stage);
    return { col, view, goalY, wave: () => (view.children[0] as Text).text };
  };

  it('counts the yards over a bar that lights bead by bead, the lines below making room', () => {
    const { col, view, goalY, wave } = column(5);
    expect(wave()).toBe(t('run.yard', { n: 2, total: 5 }));
    expect(view.children[3].y).toBeGreaterThan(goalY);
    const bar = view.children[4];
    const lit = () => bar.children[1].getLocalBounds().width;
    expect(lit()).toBe(0);
    col.setYard(2, 5, 50);
    const half = lit();
    expect(half).toBeGreaterThan(0);
    col.setYard(2, 5, 100);
    expect(lit()).toBeGreaterThan(half * 1.8);
    col.setYard(3, 5, 0);
    expect(lit()).toBe(0);
    expect(wave()).toBe(t('run.yard', { n: 3, total: 5 }));
    // a new layout (the window turned) keeps the yard and its bar
    const turned = new Container();
    col.layout(turned, 150);
    expect((turned.children[0] as Text).text).toBe(t('run.yard', { n: 3, total: 5 }));
    expect(turned.children).toHaveLength(5);
  });

  it("hangs a stage's yards and hall on one string, through the hall and a new layout", () => {
    const { col, view, goalY } = column(5, true);
    const string = view.children[4];
    expect(view.children[3].y).toBeGreaterThan(goalY);
    // the beads and the cord, then a station for each other yard and the hall
    expect(string.children).toHaveLength(5);
    const drawn = string.children[0];
    col.setYard(2, 5, 1, true);
    expect(string.children[0]).toBe(drawn);
    col.setYard(2, 5, 60, true);
    expect(string.children[0]).not.toBe(drawn);
    col.setYard(5, 5, null, true);
    expect(string.children).toHaveLength(6);
    expect(string.visible).toBe(true);
    const turned = new Container();
    col.layout(turned, 150);
    expect((turned.children[0] as Text).text).toBe(t('run.hall', { n: 5, total: 5 }));
    expect(turned.children[4].children).toHaveLength(6);
  });

  it('keeps counting waves when the run has a single yard', () => {
    const { view, wave } = column(1);
    expect(wave()).toBe(t('run.wave', { wave: 6, total: 20 }));
    expect(view.children).toHaveLength(5);
  });
});

describe('HudColumn countdown', () => {
  it('turns saffron in its last seconds and back to gold on the plain chest line', () => {
    const col = new HudColumn(30, false);
    const view = new Container();
    col.layout(view, 300);
    col.setWave(1);
    const goal = () => view.children[3] as Text;
    col.setNextChest(5, 'in 7', 7);
    col.setNextChest(5, 'in 6', 6);
    expect(goal().style.fill).toBe(COLORS.gold);
    setMotionInstant(false);
    col.setNextChest(5, 'in 4', 4);
    expect(goal().text).toBe('in 4');
    expect(goal().style.fill).toBe(COLORS.saffron);
    col.setNextChest(5);
    expect(goal().style.fill).toBe(COLORS.gold);
  });

  it('says the wave being fought pays the chest, not that the chest is a wave away', () => {
    const col = new HudColumn(20, false);
    const view = new Container();
    col.layout(view, 300);
    col.setWave(19);
    col.setNextChest(20);
    const goal = () => (view.children[3] as Text).text;
    expect(goal()).toBe(t('run.nextChest', { wave: 20 }));
    col.setWave(20);
    expect(goal()).toBe(t('run.chestNow'));
  });

  it('starts saffron on a last-seconds number and stays so over a relayout', () => {
    const col = new HudColumn(30, false);
    let view = new Container();
    col.layout(view, 300);
    col.setWave(1);
    col.setNextChest(5, 'in 3', 3);
    expect((view.children[3] as Text).style.fill).toBe(COLORS.saffron);
    view = new Container();
    col.layout(view, 300);
    expect((view.children[3] as Text).style.fill).toBe(COLORS.saffron);
  });

  it('hides the lines under the counter while the cards are open, the counter staying', () => {
    const col = new HudColumn(30, false);
    const view = new Container();
    col.layout(view, 300);
    col.setWave(4);
    col.setTimer(0);
    col.setLastFall(9);
    col.setNextChest(5);
    const shown = () => view.children.map((c) => c.visible);
    expect(shown()).toEqual([true, true, true, true]);
    col.hush(true);
    expect(shown()).toEqual(PAPER_CARDS ? [true, false, false, false] : [true, true, true, true]);
    col.layout((view.removeChildren(), view), 300);
    expect(shown()).toEqual(PAPER_CARDS ? [true, false, false, false] : [true, true, true, true]);
    col.hush(false);
    expect(shown()).toEqual([true, true, true, true]);
  });
});
