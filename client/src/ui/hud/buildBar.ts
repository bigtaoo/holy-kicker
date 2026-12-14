import { ColorMatrixFilter, Container, Graphics, GraphicsContext, Sprite, type Text, type Texture } from 'pixi.js';
import { MAX_LEVEL } from '@hk/engine/content';
import type { BuildSlot } from './buildSlots';
import type { Charge } from './spellCharges';
import { bump, goldBurst } from './hudFx';
import { slotChange, type SlotChange } from './hudMotion';
import { popIn } from '../motion/nodeTween';
import { uiSound } from '../widgets/uiSound';
import { THEME } from '../../theme';
import { RIBBON } from '../widgets/palette';
import { COLORS } from '../widgets/colors';
import { label } from '../widgets/text';

// The build strip under the experience bar: one round badge per slot with the item icon and
// its level as pips. An evolved item gets a gold rim and gold pips; a ready one pulses gold
// (its evolution comes on the next level-up); a maxed one still missing its passive shows that
// passive small on its corner; an inscribed one wears its seal on the other. A spell recharging is darkened
// by a clock sweep that opens from twelve o'clock, with the seconds left on the bell and the incense.
// Each slot is redrawn on its own when it changes: a new item pops in, a level's new pips light
// one after another, an evolution turns the rim gold with a burst. While a picked card's icon is
// on its way (expect), that slot's change waits for it to land (land), or HOLD_MAX seconds at most.

export type IconSheet = ReadonlyMap<string, Texture>;

const R = 44;
const GAP = 12;
/** Extra room between the relic, the spells and the passives. */
const GROUP_GAP = 30;
const PIP_R = 7;
const PIP_STEP = 16;
const GOLD = COLORS.gold;

export const KIND_RIM: Record<BuildSlot['kind'], number> = {
  relic: COLORS.saffron,
  spell: THEME === 'corgi' ? COLORS.slate : RIBBON.spell,
  passive: COLORS.jade,
};

/** The icon of `id` scaled to fit `size`, or null if the sheet lacks it. */
export function iconSprite(icons: IconSheet, id: string, size: number): Sprite | null {
  const tex = icons.get(id);
  if (!tex) return null;
  const s = new Sprite(tex);
  s.anchor.set(0.5);
  s.scale.set(size / Math.max(tex.width, tex.height));
  return s;
}

/** The evolved item's icon: its own "<id>_evo" frame where the sheet has one (the corgi's Repair
 *  Field), else the base icon. */
export function evolvedIcon(icons: IconSheet, id: string, size: number): Sprite | null {
  return iconSprite(icons, `${id}_evo`, size) ?? iconSprite(icons, id, size);
}

/** The padlock on locked things, `size` across; a drawn one when the sheet has none. */
export function lockIcon(icons: IconSheet, size: number): Container {
  const icon = iconSprite(icons, 'lock', size);
  if (icon) return icon;
  const g = new Graphics().roundRect(-size * 0.3, -size * 0.05, size * 0.6, size * 0.45, 6).fill(COLORS.trim).stroke({
    color: COLORS.outline,
    width: 4,
  });
  return g.arc(0, -size * 0.05, size * 0.2, Math.PI, 0).stroke({ color: COLORS.outline, width: 6 });
}

/** Locked or not found yet: one grey look, shared by every such picture (darker on light badges). */
const greys: Partial<Record<'light' | 'dark', ColorMatrixFilter>> = {};

/**
 * Turns a picture into its grey silhouette, the look of everything out of reach (a locked
 * relic, tab or rail, an item not found yet): still recognisable, plainly not yours, where a
 * faded colour picture only looked washed out on the light badges. On a dark bar (`onDark`) it
 * only loses its colour, since darkening it there would lose the picture.
 */
export function lockedLook(view: Container, onDark = false): void {
  const key = onDark ? 'dark' : 'light';
  let f = greys[key];
  if (!f) {
    f = greys[key] = new ColorMatrixFilter();
    f.desaturate();
    f.brightness(onDark ? 1.1 : 0.72, true);
  }
  view.filters = [f];
  view.alpha = onDark ? 0.7 : 0.8;
}

/** Steps of the recharge sweep: a step is 3 degrees of the clock. */
const SWEEP_STEPS = 120;
/** The sweep at each step, drawn once and shared by every badge: redrawing it as it moved
 *  rebuilt its geometry most frames, for each spell recharging. */
const sweepShapes: GraphicsContext[] = [];

function sweepShape(step: number): GraphicsContext {
  let g = sweepShapes[step];
  if (!g) {
    g = sweepShapes[step] = new GraphicsContext();
    // the dark part is what is still to wait; the bright part grows clockwise from the top
    const share = step / SWEEP_STEPS;
    if (step > 0)
      g.moveTo(0, 0).arc(0, 0, R - 6, -Math.PI / 2 + (1 - share) * Math.PI * 2, Math.PI * 1.5).closePath().fill({ color: COLORS.outline,
        alpha: 0.62 });
  }
  return g;
}

/** An inscribed item's seal (art/icons/seals) on its badge's lower left, across from the `needs` hint. */
function sealMark(icons: IconSheet, id: string): Container {
  const r = R * 0.5;
  const mark = new Container();
  mark.position.set(-R * 0.7, R * 0.5);
  mark.addChild(new Graphics().circle(0, 0, r).fill(COLORS.panel).stroke({ color: COLORS.outline, width: 5 })
    .circle(0, 0, r - 3).stroke({ color: GOLD, width: 3 }));
  const seal = iconSprite(icons, `ins_${id}`, r * 1.7);
  if (seal) mark.addChild(seal);
  return mark;
}

/** Seconds a slot's change waits at most for the picked card's icon to land. */
const HOLD_MAX = 1.2;
/** Seconds between two new pips lighting. */
const PIP_STAGGER = 0.09;

/** One slot's badge as drawn, and the parts update and setCharges reach. */
interface SlotView {
  slot: BuildSlot;
  view: Container;
  sweep: Sweep | null;
  glow: Graphics | null;
}

/** A spell badge's recharge overlay, changed only when its numbers change. */
interface Sweep {
  dark: Graphics;
  secs: Text;
  step: number;
  /** The seconds the count shows, 0 for none. */
  shown: number;
}

export class BuildBar {
  readonly view = new Container();
  private slots: SlotView[] = [];
  /** The picked card's icon on its way here, and the change it holds back until it lands. */
  private awaiting: { icon: string; t: number; held: { index: number; next: BuildSlot } | null } | null = null;
  private t = 0;

  constructor(private readonly icons: IconSheet) {
    this.view.eventMode = 'none';
  }

  /** Total width of the strip, so the HUD can centre it. */
  static width(count: number): number {
    return count * R * 2 + (count - 3) * GAP + 2 * GROUP_GAP;
  }

  /** The strip's slots; the first look, or a different number of slots, draws them all as they are. */
  draw(slots: readonly BuildSlot[]): void {
    if (slots.length !== this.slots.length) {
      this.view.removeChildren().forEach((c) => c.destroy({ children: true }));
      this.awaiting = null;
      let x = -BuildBar.width(slots.length) / 2 + R;
      this.slots = slots.map((slot, i) => {
        if (i > 0) x += slots[i - 1].kind === slot.kind ? R * 2 + GAP : R * 2 + GROUP_GAP;
        const sv = this.badge(slot, slot.level);
        sv.view.x = x;
        this.view.addChild(sv.view);
        return sv;
      });
      return;
    }
    slots.forEach((next, i) => {
      const a = this.awaiting;
      if (a?.held?.index === i) a.held.next = next;
      else if (slotChange(this.slots[i].slot, next) === 'none') return;
      else if (a && !a.held && next.icon === a.icon) a.held = { index: i, next };
      else this.swap(i, next);
    });
  }

  /** A picked card's icon `icon` is flying here: the slot it changes waits for land. */
  expect(icon: string): void {
    this.flush();
    this.awaiting = { icon, t: HOLD_MAX, held: null };
  }

  /**
   * Where the slot for `icon` sits, in the strip's parent, and the icon's size there: the slot
   * holding it, else the first empty one of `kind`; null when no slot takes it.
   */
  target(kind: BuildSlot['kind'] | null, icon: string): { x: number; y: number; size: number } | null {
    let i = this.slots.findIndex((s) => s.slot.icon === icon || s.slot.own === icon);
    if (i < 0 && kind) i = this.slots.findIndex((s) => s.slot.kind === kind && s.slot.state === 'empty');
    return i >= 0 ? { x: this.view.x + this.slots[i].view.x, y: this.view.y, size: R * 1.6 } : null;
  }

  /** The flying icon arrived: its slot shows its change now, with a bump. */
  land(): void {
    const a = this.awaiting;
    const index = a ? (a.held?.index ?? this.slots.findIndex((s) => s.slot.icon === a.icon)) : -1;
    const change = this.flush();
    uiSound('pick');
    // a new item pops in already: a bump on top took the pop's starting scale as its own and, when
    // both ended on one slow frame (the 0.1 s step cap), left the badge at that starting size
    if (index >= 0 && change !== 'new') bump(this.slots[index].view);
  }

  update(dt: number): void {
    this.t += dt;
    if (this.awaiting && (this.awaiting.t -= dt) <= 0) this.flush();
    const a = 0.55 + 0.45 * Math.sin(this.t * 6);
    for (const s of this.slots) if (s.glow) s.glow.alpha = a;
  }

  /** Each spell's recharge, in spell slot order (spellCharges). */
  setCharges(charges: readonly (Charge | null)[]): void {
    let i = 0;
    for (const s of this.slots) {
      if (s.slot.kind !== 'spell') continue;
      const c = charges[i++];
      const w = s.sweep;
      if (!w) continue;
      const step = c ? Math.round(c.share * SWEEP_STEPS) : 0;
      if (step !== w.step) w.dark.context = sweepShape(w.step = step);
      const secs = c ? c.secs : 0;
      if (secs !== w.shown) w.secs.text = (w.shown = secs) > 0 ? String(secs) : '';
    }
  }

  /** Lets a held change go; how the slot changed, or null for no held change. */
  private flush(): SlotChange | null {
    const held = this.awaiting?.held;
    this.awaiting = null;
    return held ? this.swap(held.index, held.next) : null;
  }

  /** Redraws slot `i` as `next` in its place, animating how it changed. */
  private swap(i: number, next: BuildSlot): SlotChange {
    const old = this.slots[i];
    const change: SlotChange = slotChange(old.slot, next);
    if (change === 'none') return change;
    const fresh = this.badge(next, change === 'level' ? old.slot.level : next.level);
    fresh.view.x = old.view.x;
    this.view.addChildAt(fresh.view, this.view.getChildIndex(old.view));
    old.view.destroy({ children: true });
    this.slots[i] = fresh;
    if (change === 'new') popIn(fresh.view, { from: 0.3, dur: 0.28 });
    if (change === 'evolve') {
      goldBurst(this.view, fresh.view.x, 0, R);
      bump(fresh.view, 0.3, 0.32);
    }
    return change;
  }

  /** A slot's badge; its pips from `lit` up light one after another. */
  private badge(slot: BuildSlot, lit: number): SlotView {
    const c = new Container();
    const sv: SlotView = { slot, view: c, sweep: null, glow: null };
    const empty = slot.state === 'empty';
    const rim = slot.state === 'evolved' ? GOLD : empty ? COLORS.dim : KIND_RIM[slot.kind];
    c.addChild(new Graphics().circle(0, 0, R).fill(empty ? COLORS.panelLocked : COLORS.panel)
      .stroke({ color: COLORS.outline, width: 10 }).circle(0, 0, R - 4).stroke({ color: rim, width: slot.state === 'evolved' ? 6 : 4 }));
    if (empty) {
      c.alpha = 0.6;
      // the monk's own card shows faintly what it will be
      const ghost = slot.own && iconSprite(this.icons, slot.own, R * 1.6);
      if (ghost) c.addChild(Object.assign(ghost, { alpha: 0.35 }));
      return sv;
    }
    if (slot.state === 'ready') {
      const glow = new Graphics().circle(0, 0, R + 8).stroke({ color: GOLD, width: 6 });
      sv.glow = glow;
      c.addChild(glow);
    }
    const icon = slot.icon && (slot.state === 'evolved' ? evolvedIcon : iconSprite)(this.icons, slot.icon, R * 1.6);
    if (icon) c.addChild(icon);
    const sweep = slot.kind === 'spell'
      ? { dark: new Graphics(sweepShape(0)), secs: label('', 48, COLORS.text, { stroke: { color: COLORS.outline, width: 8 } }), step: 0,
        shown: 0 }
      : null;
    if (sweep) {
      sv.sweep = sweep;
      c.addChild(sweep.dark);
    }
    const pips = new Graphics();
    const left = -((MAX_LEVEL - 1) * PIP_STEP) / 2;
    const lights: Graphics[] = [];
    const lit2 = slot.state === 'evolved' ? GOLD : rim;
    for (let i = 0; i < MAX_LEVEL; i++) {
      const px = left + i * PIP_STEP;
      // a pip lit before this look is drawn with the rest; a new one is its own node, to pop in
      const fill = i < slot.level && i < lit ? lit2 : COLORS.panelLocked;
      pips.circle(px, R + 14, PIP_R).fill(fill).stroke({ color: COLORS.outline, width: 3 });
      if (i < lit || i >= slot.level) continue;
      const g = new Graphics().circle(0, 0, PIP_R).fill(lit2).stroke({ color: COLORS.outline, width: 3 });
      g.position.set(px, R + 14);
      lights.push(g);
    }
    c.addChild(pips, ...lights);
    lights.forEach((g, k) => popIn(g, { from: 0.2, dur: 0.24, delay: k * PIP_STAGGER }));
    if (slot.needs) {
      // the passive this maxed item still needs, on its lower right
      const r = R * 0.6;
      const hint = new Container();
      hint.position.set(R * 0.7, R * 0.5);
      hint.addChild(new Graphics().circle(0, 0, r).fill(COLORS.panelLocked).stroke({ color: COLORS.outline, width: 5 })
        .circle(0, 0, r - 3).stroke({ color: GOLD, width: 3 }));
      const small = iconSprite(this.icons, slot.needs, r * 1.5);
      if (small) {
        small.alpha = 0.85;
        hint.addChild(small);
      }
      c.addChild(hint);
    }
    if (slot.ins && slot.icon) c.addChild(sealMark(this.icons, slot.icon));
    if (sweep) c.addChild(sweep.secs);
    return sv;
  }
}
