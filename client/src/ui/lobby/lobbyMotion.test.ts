import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, Graphics, Text } from 'pixi.js';
import { formatAmount } from '../../i18n';
import { installHeadless } from '../../testkit/headless';
import { entrances } from '../motion/clock';
import { setMotionInstant } from '../motion/policy';
import { LobbyMotion } from './lobbyMotion';
import { PANEL_CLOSE, PANEL_FROM, TAB_DX } from './lobbyMotionTiming';
import { purse } from './lobbyPurse';
import { LobbyToast } from './lobbyToast';
import { ScreenWipe } from '../motion/screenWipe';
import type { Screen, UiFrame } from '../layout/uiLayout';
import { onUiSound, type UiCue } from '../widgets/uiSound';
import { renderOnce } from '../../testkit/double';

// The lobby's motion on real Pixi nodes with motion on: the moves start where they should, stand
// mid-way after a few frames and settle where the layout put the nodes.

installHeadless();

const f: UiFrame = { scale: 1, x: 0, y: 0, w: 1080, h: 1920 };
let clock = 0;
let cues: UiCue[] = [];

/** Advances the fake clocks by `s` seconds and draws every node under `root` once. */
function frame(root: Container, s: number): void {
  clock += s * 1000;
  const walk = (c: Container): void => {
    renderOnce(c);
    for (const k of [...c.children]) walk(k);
  };
  walk(root);
}

function settle(root: Container): void {
  for (let i = 0; i < 40; i++) frame(root, 0.05);
}

/** A lobby view as LobbyScreen builds it: a top bar with the purse, a tab's content, the tab bar. */
function lobby(tab: 'shop' | 'play', counts: { copper: number; jade: number }, extra: (view: Container) => void = () => {}) {
  const view = new Container();
  const scene = view.addChild(new Container());
  const bar = view.addChild(new Container());
  for (const kind of ['copper', 'jade'] as const) {
    const coin = bar.addChild(new Container());
    coin.label = `coin_${kind}`;
    const amount = bar.addChild(new Text({ text: String(counts[kind]) }));
    amount.label = `amount_${kind}`;
    amount.position.set(kind === 'copper' ? 600 : 900, 60);
  }
  const content = view.addChild(new Container());
  content.x = 100;
  const list = content.addChild(new Container());
  list.label = 'list';
  for (let i = 0; i < 4; i++) list.addChild(new Container()).y = i * 200;
  const play = view.addChild(new Container());
  play.label = 'play';
  const tabs = view.addChild(new Container());
  const glow = tabs.addChild(new Graphics().rect(0, 0, 10, 10).fill(0));
  glow.label = 'tabGlow';
  glow.x = tab === 'shop' ? 100 : 540;
  const cell = tabs.addChild(new Container());
  const pic = cell.addChild(new Container());
  pic.label = 'tabPic';
  pic.y = -38;
  const dot = cell.addChild(new Graphics().circle(30, 30, 10).fill(0xff0000));
  dot.label = 'dot';
  const badge = cell.addChild(new Container());
  badge.label = 'badge';
  badge.addChild(new Text({ text: '2' }));
  extra(view);
  return { view, scene, bar, content, list, tabs, glow, pic, dot, badge, play };
}

function panelNode(): Container {
  const root = new Container();
  root.addChild(new Graphics().rect(0, 0, 1080, 1920).fill(0)); // backdrop
  const box = root.addChild(new Container());
  box.position.set(140, 400);
  const rows = box.addChild(new Container());
  rows.label = 'list';
  for (let i = 0; i < 3; i++) rows.addChild(new Container()).y = i * 120;
  return root;
}

describe('lobby motion', () => {
  beforeEach(() => {
    clock = 0;
    cues = [];
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.spyOn(Date, 'now').mockImplementation(() => 1_000_000 + clock);
    setMotionInstant(false);
    entrances.clear();
    onUiSound((c) => cues.push(c));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setMotionInstant(null);
    onUiSound(() => {});
  });

  it('springs the highlight to the new tab, hops its icon and slides the content in from the side of travel', () => {
    const motion = new LobbyMotion();
    const money = { copper: 500, jade: 20 };
    const first = lobby('play', money);
    motion.after(first.view, { f, scene: first.scene, tabs: first.tabs, content: [first.content], tab: 'play',
      purse: { bar: first.bar, ...money, flying: () => false } });
    // a lobby that opens on its tab plays no switch
    expect(first.content.x).toBe(100);
    expect(cues).toEqual([]);

    motion.before();
    const next = lobby('shop', money);
    motion.after(next.view, { f, scene: next.scene, tabs: next.tabs, content: [next.content], tab: 'shop',
      purse: { bar: next.bar, ...money, flying: () => false } });
    expect(cues).toEqual(['uiTab']);
    // shop is left of play: the content comes in from the left, the glow starts at play's x
    expect(next.content.x).toBe(100 - TAB_DX);
    expect(next.content.alpha).toBe(0);
    expect(next.glow.x).toBeCloseTo(540);
    expect(next.list.children[0].alpha).toBe(0);
    // the tab left stays a moment over the new courtyard, under the new content, deaf to taps
    const kids = next.view.children;
    expect(kids.indexOf(first.scene)).toBe(kids.indexOf(next.scene) + 1);
    expect(kids.indexOf(first.content)).toBeLessThan(kids.indexOf(next.content));
    expect(first.content.eventMode).toBe('none');
    frame(next.view, 0.08);
    expect(first.content.alpha).toBeLessThan(1);
    expect(first.content.x).toBeGreaterThan(100);
    expect(first.scene.alpha).toBeLessThan(1);
    expect(first.scene.alpha).toBeGreaterThan(0);
    expect(next.content.x).toBeGreaterThan(100 - TAB_DX);
    expect(next.content.x).toBeLessThan(100);
    expect(next.glow.x).toBeLessThan(540);
    expect(next.pic.y).toBeLessThan(-38);
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    settle(next.view);
    expect(next.content.x).toBe(100);
    expect(next.content.alpha).toBe(1);
    expect(next.glow.x).toBeCloseTo(100);
    expect(next.pic.y).toBeCloseTo(-38);
    expect(next.list.children.map((r) => r.y)).toEqual([0, 200, 400, 600]);
    vi.runAllTimers();
    vi.useRealTimers();
    expect(first.scene.destroyed).toBe(true);
    expect(first.content.destroyed).toBe(true);
    // a rebuild on the same tab drops the last layout's nodes at once
    motion.before();
    const again = lobby('shop', money);
    motion.after(again.view, { f, scene: again.scene, tabs: again.tabs, content: [again.content], tab: 'shop',
      purse: { bar: again.bar, ...money, flying: () => false } });
    expect(next.scene.destroyed).toBe(true);
    expect(next.content.destroyed).toBe(true);
    expect(again.view.children).not.toContain(next.content);
  });

  it('opens a panel with a pop over a fading backdrop once, keeps it open through rebuilds, fades it out on closing', () => {
    const motion = new LobbyMotion();
    const money = { copper: 500, jade: 20 };
    const build = (open: boolean) => {
      motion.before();
      let root: Container | null = null;
      const l = lobby('play', money, (view) => {
        if (open) root = view.addChild(motion.panel('settings', panelNode()));
      });
      motion.after(l.view, { f, scene: l.scene, tabs: l.tabs, content: [l.content], tab: 'play',
        purse: { bar: l.bar, ...money, flying: () => false } });
      return { ...l, root: root as Container | null };
    };
    const a = build(true);
    expect(cues).toEqual(['uiOpen']);
    const [back, box] = a.root!.children;
    expect(back.alpha).toBe(0);
    expect(box.scale.x).toBeCloseTo(PANEL_FROM);
    expect(box.alpha).toBe(0);
    frame(a.view, 0.1);
    expect(back.alpha).toBeGreaterThan(0.5);
    settle(a.view);
    expect(back.alpha).toBe(1);
    expect(box.scale.x).toBeCloseTo(1);
    expect(box.position.x).toBeCloseTo(140);
    expect(box.alpha).toBe(1);

    // a rebuild while it is open: the fresh panel stands open at once, no second sound
    const b = build(true);
    expect(cues).toEqual(['uiOpen']);
    expect(b.root!.children[1].scale.x).toBeCloseTo(1);
    expect(a.root!.destroyed).toBe(true);

    // closed: the last panel lives on over the lobby, deaf to taps, until it has faded
    const c = build(false);
    expect(cues).toEqual(['uiOpen', 'uiClose']);
    const closing = b.root!;
    expect(closing.parent).toBe(c.view);
    expect(closing.eventMode).toBe('none');
    frame(c.view, PANEL_CLOSE / 2);
    expect(closing.alpha).toBeGreaterThan(0);
    expect(closing.alpha).toBeLessThan(1);
    frame(c.view, PANEL_CLOSE);
    expect(closing.visible).toBe(false);

    // opened again later, it pops again
    build(true);
    expect(cues).toEqual(['uiOpen', 'uiClose', 'uiOpen']);
  });

  it('keeps the lobby dimmed when one panel gives way to another', () => {
    const motion = new LobbyMotion();
    const money = { copper: 500, jade: 20 };
    const build = (key: string) => {
      motion.before();
      let root: Container | null = null;
      const l = lobby('play', money, (view) => {
        root = view.addChild(motion.panel(key, panelNode()));
      });
      motion.after(l.view, { f, scene: l.scene, tabs: l.tabs, content: [l.content], tab: 'play',
        purse: { bar: l.bar, ...money, flying: () => false } });
      return { ...l, root: root as unknown as Container };
    };
    const a = build('settings');
    settle(a.view);
    const b = build('account');
    expect(cues).toEqual(['uiOpen', 'uiOpen', 'uiClose']);
    // the new backdrop stands at full strength, the old one is gone, the new box still pops
    expect(b.root.children[0].alpha).toBe(1);
    expect(a.root.children[0].visible).toBe(false);
    expect(b.root.children[1].scale.x).toBeCloseTo(PANEL_FROM);
    expect(a.root.parent).toBe(b.view);
  });

  it('breathes red dots and PLAY on a shared clock and hops a badge whose count changed', () => {
    const motion = new LobbyMotion();
    const money = { copper: 500, jade: 20 };
    const a = lobby('play', money);
    motion.after(a.view, { f, scene: a.scene, tabs: a.tabs, content: [a.content], tab: 'play',
      purse: { bar: a.bar, ...money, flying: () => false } });
    frame(a.view, 0.8);
    expect(a.dot.scale.x).toBeGreaterThan(1.05);
    expect(a.play.scale.x).toBeGreaterThan(1);
    expect(a.badge.scale.x).toBe(1);

    motion.before();
    const b = lobby('play', money, () => {});
    (b.badge.children[0] as Text).text = '3';
    motion.after(b.view, { f, scene: b.scene, tabs: b.tabs, content: [b.content], tab: 'play',
      purse: { bar: b.bar, ...money, flying: () => false } });
    frame(b.view, 0.15);
    expect(b.badge.scale.x).toBeGreaterThan(1.1);
    settle(b.view);
    expect(b.badge.scale.x).toBeCloseTo(1);
  });

  it('rolls the purse to a new amount, floats a spend and bumps the coin on a gain', () => {
    const at = (copper: number, jade: number, flying = false) => {
      const l = lobby('play', { copper, jade });
      purse({ bar: l.bar, copper, jade, flying: () => flying });
      return l;
    };
    at(1000, 50);
    clock += 5000; // any roll from an earlier lobby has ended
    const spent = at(600, 50);
    const amount = spent.bar.getChildByLabel('amount_copper') as Text;
    expect(amount.text).toBe(formatAmount(1000));
    const float = spent.bar.children.find((k) => k instanceof Text && k.text.startsWith('−')) as Text;
    expect(float.text).toContain('400');
    frame(spent.bar, 0.25);
    const mid = Number(amount.text.replace(/\D/g, ''));
    expect(mid).toBeLessThan(1000);
    expect(mid).toBeGreaterThan(600);
    settle(spent.bar);
    expect(amount.text).toBe(formatAmount(600));
    expect(float.visible).toBe(false);

    const gained = at(600, 80);
    const coin = gained.bar.getChildByLabel('coin_jade')!;
    frame(gained.bar, 0.15);
    expect(coin.scale.x).toBeGreaterThan(1.1);
    settle(gained.bar);
    expect(coin.scale.x).toBeCloseTo(1);
    expect((gained.bar.getChildByLabel('amount_jade') as Text).text).toBe('80');

    // a reward flight counts its own landing: no roll from here
    const flown = at(900, 80, true);
    expect((flown.bar.getChildByLabel('amount_copper') as Text).text).toBe('900');
  });

  it('slides a toast up into place, puts it back after a rebuild and takes it away at its end', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      const toast = new LobbyToast();
      const view = new Container();
      toast.show(view, f, 'hello', 1000);
      const node = view.children[0];
      const y = node.y;
      expect(node.alpha).toBe(0);
      vi.advanceTimersByTime(300);
      frame(view, 0);
      expect(node.y).toBeLessThan(y);
      expect(node.alpha).toBe(1);
      const rebuilt = new Container();
      toast.restore(rebuilt, f);
      expect(node.destroyed).toBe(true);
      expect(rebuilt.children[0].alpha).toBe(1);
      vi.advanceTimersByTime(700);
      expect(rebuilt.children.length).toBe(0);
      toast.restore(new Container(), f);
      toast.destroy();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('screen wipe', () => {
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    setMotionInstant(false);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setMotionInstant(null);
  });

  class Lobby implements Screen {
    readonly view = new Container();
    gone = false;
    layout(): void {}
    destroy(): void {
      this.gone = true;
      this.view.destroy({ children: true });
    }
  }
  class Hud extends Lobby {}

  it('keeps a safe screen under the ink until it is covered, then uncovers the next', () => {
    const layer = new Container();
    const wipe = new ScreenWipe(layer, () => ({ width: 1080, height: 1920 }), (s) => s instanceof Lobby && !(s instanceof Hud));
    const first = new Lobby();
    layer.addChild(first.view);
    wipe.swap(null, first);
    // the first screen comes in without a wipe
    expect(layer.children.length).toBe(1);
    const next = new Hud();
    layer.addChild(next.view);
    wipe.swap(first, next);
    expect(first.gone).toBe(false);
    expect(first.view.interactiveChildren).toBe(false);
    const ink = layer.children.at(-1)!;
    expect(ink.visible).toBe(true);
    frame(layer, 0.1);
    expect(first.gone).toBe(false);
    frame(layer, 0.1);
    expect(first.gone).toBe(true);
    for (let i = 0; i < 20; i++) frame(layer, 0.05);
    expect(ink.visible).toBe(false);

    // leaving the unsafe one: it goes at once, the ink only uncovers
    const back = new Lobby();
    layer.addChild(back.view);
    wipe.swap(next, back);
    expect(next.gone).toBe(true);
    expect(ink.visible).toBe(true);
    for (let i = 0; i < 20; i++) frame(layer, 0.05);
    expect(ink.visible).toBe(false);
  });

  it('swaps at once when motion is instant', () => {
    setMotionInstant(true);
    const layer = new Container();
    const wipe = new ScreenWipe(layer, () => ({ width: 1080, height: 1920 }), () => true);
    const a = new Lobby(), b = new Lobby();
    wipe.swap(null, a);
    wipe.swap(a, b);
    expect(a.gone).toBe(true);
    wipe.swap(b, null);
    expect(b.gone).toBe(true);
  });
});
