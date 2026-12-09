import type { Container } from 'pixi.js';
import { TABS, type Tab } from '../../meta/progress';
import { entrances } from '../motion/clock';
import { clamp01, inOutSine } from '../motion/ease';
import { drive } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { badgeHop, BADGE_HOP, breatheAt, GLOW, glowX, HOP, hopY, rowIn, rowsEnd, SCENE_FADE, TAB_OUT, TAB_SLIDE, tabOut,
  tabSlide } from './lobbyMotionTiming';
import { purse, type Purse } from './lobbyPurse';
import { fadeAway, popFrames } from '../motion/panelMotion';
import type { UiFrame } from '../layout/uiLayout';
import { uiSound } from '../widgets/uiSound';

// The lobby's motion (docs/design.md "UI motion"). The lobby rebuilds its whole view on every
// relayout, so nothing here is timed by a node: each move is keyed on the shared entrance clock
// and put on the fresh nodes again after each rebuild, from where it stands. A panel opens once
// when its key first shows and closes when its key is gone; a tab switch slides the new tab in;
// badges hop when their count changes; red dots and PLAY breathe on a clock of their own.

const TAB = 'lobby:tab';
/** Panels some lobby showed: a new lobby that no longer shows one forgets it, so it opens with a pop next time. */
let openKeys = new Set<string>();

/** Nodes a breathe or hop was put on: a node that outlives a relayout (the merge effect) gets it once. */
const moved = new WeakSet<Container>();

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

/** Puts `frame` on its nodes now and on every frame `node` is drawn until it says it is done. */
function play(node: Container, frame: () => boolean): void {
  if (frame()) return;
  drive(node, () => frame());
}

/** The panels this layout shows, as the lobby builds them, and what the rest of the motion needs. */
export interface LobbyMoves {
  f: UiFrame;
  /** The courtyard behind the tab, drawn under everything but the plain fill. */
  scene: Container;
  tabs: Container;
  /** The open tab's nodes, between the top bar and the tab bar. */
  content: Container[];
  tab: Tab;
  purse: Purse;
}

export class LobbyMotion {
  /** The panels the last layout showed, by key, kept apart from the view while it is rebuilt. */
  private shown = new Map<string, Container>();
  private fresh = new Map<string, Container>();
  private tab: Tab | null = null;
  /** The highlight's x on the tab left, and which way the switch went. */
  private glowFrom = 0;
  private glowAt = 0;
  private dir = 0;
  /** A tab switch has played in this lobby: a new lobby opens on its tab without one. */
  private switched = false;
  /** Each badge's last count, by where it stands. */
  private readonly counts = new Map<string, string>();
  /** The last layout's courtyard and tab content, taken out before a rebuild to leave if the tab changed. */
  private scene: Container | null = null;
  private content: Container[] = [];

  /** Before the lobby clears its view: the last layout's panels, courtyard and tab are taken out so they live on to leave. */
  before(): void {
    for (const node of this.shown.values()) node.parent?.removeChild(node);
    if (this.scene) this.scene.parent?.removeChild(this.scene);
    for (const node of this.content) node.parent?.removeChild(node);
  }

  /** Registers `node` (or `root` inside it) as the panel `key` of this layout; returns `node`. */
  panel<T extends Container>(key: string | null, node: T, root: Container | undefined = node): T {
    if (key && root) this.fresh.set(key, root);
    return node;
  }

  /** After the lobby has built its view: opens and closes the panels, moves the tab bar and the marks. */
  after(view: Container, m: LobbyMoves): void {
    this.marks(view);
    // one panel giving way to another (settings to its account page) keeps the lobby dimmed throughout
    const closing = [...this.shown.keys()].some((k) => !this.fresh.has(k));
    const opening = [...this.fresh.keys()].some((k) => !this.shown.has(k));
    for (const [key, root] of this.fresh) this.open(key, root, m.f, closing);
    for (const [key, old] of this.shown) {
      if (this.fresh.has(key)) old.destroy({ children: true });
      else this.close(view, key, old, opening);
    }
    for (const key of openKeys) if (!this.fresh.has(key) && !this.shown.has(key)) entrances.end(key);
    openKeys = new Set(this.fresh.keys());
    this.shown = this.fresh;
    this.fresh = new Map();
    const turned = this.tabs(m);
    purse(m.purse);
    this.leave(view, m, turned);
  }

  /** The tab left fades out over the new one: its courtyard under the new content, its content sliding off the other way. */
  private leave(view: Container, m: LobbyMoves, turned: boolean): void {
    const scene = this.scene, content = this.content;
    this.scene = m.scene;
    this.content = m.content.slice();
    const gone = [scene, ...content].filter((n): n is Container => !!n && !n.destroyed);
    if (!turned || motionInstant() || m.scene.parent !== view) {
      for (const n of gone) n.destroy({ children: true });
      return;
    }
    let at = view.getChildIndex(m.scene) + 1;
    const dir = this.dir;
    for (const n of gone) {
      view.addChildAt(n, at++);
      n.eventMode = 'none';
      n.interactiveChildren = false;
      const x = n.x, a = n.alpha, dur = n === scene ? SCENE_FADE : TAB_OUT;
      let t = 0;
      drive(n, (dt) => {
        t += dt;
        const p = clamp01(t / dur);
        if (n === scene) n.alpha = a * (1 - inOutSine(p));
        else {
          const o = tabOut(p, dir);
          n.x = x + o.dx;
          n.alpha = a * o.alpha;
        }
        if (p < 1) return false;
        n.visible = false;
        // not inside the render pass that calls this
        setTimeout(() => n.destroyed || n.destroy({ children: true }), 0);
        return true;
      });
    }
  }

  /** Pops the panel `key` open, once; `swap`: it takes over from a panel closing now, whose backdrop it keeps. */
  private open(key: string, root: Container, f: UiFrame, swap: boolean): void {
    if (entrances.begin(key)) uiSound('uiOpen');
    else swap = false;
    const at = popFrames(root, f.w / 2, f.h / 2, swap);
    play(root, () => at(entrances.age(key)));
    lists(root, key);
  }

  /** The panel `key` is gone from the layout: it lives on over the rebuilt lobby, deaf to taps, until it has faded. */
  private close(view: Container, key: string, node: Container, swap: boolean): void {
    entrances.end(key);
    if (!node.destroyed && !motionInstant()) view.addChild(node);
    fadeAway(node, swap);
  }

  /** The highlight springs from the tab left to the new one, its icon hops, the content slides in from the side of travel. */
  private tabs(m: LobbyMoves): boolean {
    const glow = m.tabs.getChildByLabel('tabGlow');
    const at = glow?.x ?? 0;
    const was = this.tab;
    const turned = was !== null && was !== m.tab;
    if (turned) {
      this.glowFrom = this.glowAt;
      this.dir = Math.sign(TABS.indexOf(m.tab) - TABS.indexOf(was));
      this.switched = true;
      entrances.start(TAB);
      uiSound('uiTab');
    }
    this.tab = m.tab;
    this.glowAt = at;
    if (!this.switched) return turned;
    const from = this.glowFrom, dir = this.dir;
    if (glow)
      play(glow, () => {
        const p = entrances.progress(TAB, GLOW);
        glow.x = glowX(from, at, p);
        return p >= 1;
      });
    const pic = m.tabs.getChildByLabel('tabPic', true);
    if (pic) {
      const y = pic.y;
      play(pic, () => {
        const p = entrances.progress(TAB, HOP);
        pic.y = y + hopY(p);
        return p >= 1;
      });
    }
    for (const node of m.content) {
      const x = node.x, a = node.alpha;
      play(node, () => {
        const p = entrances.progress(TAB, TAB_SLIDE);
        const s = tabSlide(p, dir);
        node.x = x + s.dx;
        node.alpha = a * s.alpha;
        return p >= 1;
      });
      lists(node, TAB);
    }
    return turned;
  }

  /** Red dots breathe, badges hop when their count changed since the last layout, PLAY breathes. */
  private marks(view: Container): void {
    const walk = (c: Container): void => {
      for (const k of c.children) {
        if (k.label === 'badge' && !moved.has(k)) this.badge(view, k);
        if (!k.visible) continue;
        if (k.label === 'dot') breatheDot(k);
        else walk(k);
      }
    };
    walk(view);
    const go = view.getChildByLabel('play');
    if (go && !motionInstant() && !moved.has(go)) {
      moved.add(go);
      const s = go.scale.x;
      drive(go, () => {
        go.scale.set(s * breatheAt(now(), 2.2, 0.025));
        return false;
      });
    }
  }

  private badge(view: Container, b: Container): void {
    const at = view.toLocal(b.getGlobalPosition());
    const where = `${Math.round(at.x / 10)},${Math.round(at.y / 10)}`;
    const count = !b.visible ? '' : b.children.map((k) => ('text' in k ? String(k.text) : '')).join('') || '1';
    const was = this.counts.get(where);
    this.counts.set(where, count);
    const key = `lobby:badge:${where}`;
    moved.add(b);
    if (was !== undefined && was !== count && count !== '') entrances.start(key);
    const s = b.scale.x;
    play(b, () => {
      const p = entrances.progress(key, BADGE_HOP);
      b.scale.set(s * badgeHop(p));
      return p >= 1;
    });
  }
}

/** A red dot's soft pulse about its own middle (it is drawn away from its origin). */
function breatheDot(d: Container): void {
  if (motionInstant() || moved.has(d)) return;
  moved.add(d);
  const b = d.getLocalBounds();
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  d.pivot.set(cx, cy);
  d.position.set(d.x + cx, d.y + cy);
  drive(d, () => {
    d.scale.set(breatheAt(now(), 1.6, 0.08));
    return false;
  });
}

/** Deals the rows of every list (a node labelled 'list') under `node`, timed from `key`'s start. */
function lists(node: Container, key: string): void {
  if (node.label === 'list') return deal(node, key);
  const walk = (c: Container): void => {
    for (const k of c.children) {
      if (k.label === 'list') deal(k, key);
      else walk(k);
    }
  };
  walk(node);
}

function deal(list: Container, key: string): void {
  const rows = list.children.slice();
  const base = rows.map((r) => ({ y: r.y, a: r.alpha }));
  const end = rowsEnd(rows.length);
  play(list, () => {
    const age = entrances.age(key);
    rows.forEach((r, i) => {
      if (r.destroyed) return;
      const o = rowIn(i, age);
      r.alpha = base[i].a * o.alpha;
      r.y = base[i].y + o.dy;
    });
    return age >= end;
  });
}
