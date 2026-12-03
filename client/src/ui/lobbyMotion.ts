import type { Container } from 'pixi.js';
import { TABS, type Tab } from '../meta/progress';
import { entrances } from './motion/clock';
import { clamp01 } from './motion/ease';
import { drive } from './motion/nodeTween';
import { motionInstant } from './motion/policy';
import {
  badgeHop, BADGE_HOP, breatheAt, GLOW, glowX, HOP, hopY, PANEL_CLOSE, PANEL_FADE, PANEL_POP, panelOpen, rowIn, rowsEnd, TAB_SLIDE, tabSlide,
} from './lobbyMotionTiming';
import { purse, type Purse } from './lobbyPurse';
import type { UiFrame } from './uiLayout';
import { uiSound } from './uiSound';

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

  /** Before the lobby clears its view: the last layout's panels are taken out so they live on to close. */
  before(): void {
    for (const node of this.shown.values()) node.parent?.removeChild(node);
  }

  /** Registers `node` (or `root` inside it) as the panel `key` of this layout; returns `node`. */
  panel<T extends Container>(key: string | null, node: T, root: Container | undefined = node): T {
    if (key && root) this.fresh.set(key, root);
    return node;
  }

  /** After the lobby has built its view: opens and closes the panels, moves the tab bar and the marks. */
  after(view: Container, m: LobbyMoves): void {
    this.marks(view);
    for (const [key, root] of this.fresh) this.open(key, root, m.f);
    for (const [key, old] of this.shown) {
      if (this.fresh.has(key)) old.destroy({ children: true });
      else this.close(view, key, old);
    }
    for (const key of openKeys) if (!this.fresh.has(key) && !this.shown.has(key)) entrances.end(key);
    openKeys = new Set(this.fresh.keys());
    this.shown = this.fresh;
    this.fresh = new Map();
    this.tabs(m);
    purse(m.purse);
  }

  private open(key: string, root: Container, f: UiFrame): void {
    if (entrances.begin(key)) uiSound('uiOpen');
    // the backdrop fades in; everything over it pops from the frame's middle
    const kids = root.children.slice();
    const base = kids.map((k) => ({ x: k.x, y: k.y, sx: k.scale.x, sy: k.scale.y, a: k.alpha }));
    const cx = f.w / 2, cy = f.h / 2;
    play(root, () => {
      const age = entrances.age(key);
      const o = panelOpen(age);
      kids.forEach((k, i) => {
        const b = base[i];
        if (k.destroyed) return;
        if (i === 0) {
          k.alpha = b.a * o.back;
          return;
        }
        k.position.set(cx + (b.x - cx) * o.scale, cy + (b.y - cy) * o.scale);
        k.scale.set(b.sx * o.scale, b.sy * o.scale);
        k.alpha = b.a * o.alpha;
      });
      return age >= Math.max(PANEL_POP, PANEL_FADE);
    });
    lists(root, key);
  }

  private close(view: Container, key: string, node: Container): void {
    entrances.end(key);
    uiSound('uiClose');
    if (motionInstant() || node.destroyed) {
      if (!node.destroyed) node.destroy({ children: true });
      return;
    }
    // over the rebuilt lobby, deaf to taps, fading out
    view.addChild(node);
    node.eventMode = 'none';
    node.interactiveChildren = false;
    const a = node.alpha;
    let t = 0;
    drive(node, (dt) => {
      t += dt;
      node.alpha = a * (1 - clamp01(t / PANEL_CLOSE));
      if (t < PANEL_CLOSE) return false;
      node.visible = false;
      // not inside the render pass that calls this
      setTimeout(() => node.destroyed || node.destroy({ children: true }), 0);
      return true;
    });
  }

  /** The highlight springs from the tab left to the new one, its icon hops, the content slides in from the side of travel. */
  private tabs(m: LobbyMoves): void {
    const glow = m.tabs.getChildByLabel('tabGlow');
    const at = glow?.x ?? 0;
    if (this.tab !== null && this.tab !== m.tab) {
      this.glowFrom = this.glowAt;
      this.dir = Math.sign(TABS.indexOf(m.tab) - TABS.indexOf(this.tab));
      this.switched = true;
      entrances.start(TAB);
      uiSound('uiTab');
    }
    this.tab = m.tab;
    this.glowAt = at;
    if (!this.switched) return;
    const from = this.glowFrom, dir = this.dir;
    if (glow) play(glow, () => {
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
