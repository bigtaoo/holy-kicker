import { Container, Graphics, Text } from 'pixi.js';
import { t } from '../../i18n';
import { adjusterOf, covers, dirOf, largest, nearest, nextFocus, onScreen, type Box } from '../layout/focusGeom';
import { motionInstant } from '../motion/policy';
import { COLORS } from '../widgets/colors';
import { panelKey } from '../widgets/panelKeys';

// Menus by the keys and the gamepad (docs/design.md "Controls"): a gold ring on one control of the
// screen, moved by the arrows (the D-pad and the stick send arrows, game/input/pad.ts), Enter (the
// pad's A) taps it and Escape (B) taps the open panel's Back. No screen is wired one by one: the
// candidates are the visible controls a finger could tap (a pointer cursor), and a full-screen
// backdrop keeps the ring to the panel above it, as it keeps the taps. The ring shows on the first
// arrow and hides on the next touch or click; while it is hidden, Enter and Escape reach the screen
// as before (Play again, Resume, give up). Screens that use the keys themselves (the level-up
// cards, a replay) or not at all (a run in play) say so through Screen.nav.

/** What the ring does on a screen: walks its controls, leaves the keys to it, or sleeps while the keys play the run. */
export type NavMode = 'menu' | 'own' | 'off';

export interface NavScreen {
  key?(code: string, repeat: boolean): void;
  nav?(): NavMode;
}

/** The ring stands this far outside the control it is on. */
const RING_PAD = 10;
const RING_WIDTH = 8;

/** A control's name for finding it again after its screen was drawn anew: its label and words. */
function sigOf(c: Container): string {
  let words = '';
  const visit = (n: Container): boolean => {
    if (n instanceof Text && n.text !== '') {
      words = n.text;
      return true;
    }
    return n.children.some(visit);
  };
  visit(c);
  return `${c.label ?? ''}|${words}`;
}

function boxOf(c: Container): Box {
  const b = c.getBounds();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}

const isInteractive = (c: Container) => c.eventMode === 'static' || c.eventMode === 'dynamic';

/** The controls the ring may stand on under `root`, those above its topmost full-screen backdrop, in drawing order. */
export function scanControls(root: Container, w: number, h: number,
  skip: Container | null = null): { controls: Container[]; blocker: Container | null } {
  let controls: Container[] = [];
  let blocker: Container | null = null;
  const visit = (c: Container) => {
    if (c === skip || c.destroyed || !c.visible || c.alpha <= 0.01 || c.eventMode === 'none') return;
    if (isInteractive(c)) {
      const b = boxOf(c);
      if (covers(b, w, h)) {
        // a backdrop: nothing drawn before it can be tapped, its own children still can
        controls = [];
        blocker = c;
      } else if (c.cursor === 'pointer') {
        if (onScreen(b, w, h)) controls.push(c);
        return;
      }
    }
    if (c.interactiveChildren === false) return;
    for (const ch of c.children) visit(ch);
  };
  visit(root);
  return { controls, blocker };
}

/** Whether `c` is a way back: named so, or reading Back or Close. */
function isBack(c: Container): boolean {
  if (c.label === 'back' || c.label === 'close') return true;
  const s = sigOf(c);
  return s.endsWith(`|${t('common.back')}`) || s.endsWith(`|${t('update.close')}`);
}

/** A finger's tap on `c`'s middle, the way Pixi sends one: down, up, tap. */
export function pressControl(c: Container): void {
  const b = c.getBounds();
  const global = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  for (const type of ['pointerdown', 'pointerup', 'pointertap']) {
    const e = {
      type,
      global,
      target: c,
      currentTarget: c,
      pointerType: 'mouse',
      pointerId: -7,
      button: 0,
      stopPropagation() {},
      stopImmediatePropagation() {},
      preventDefault() {},
      getLocalPosition: (node: Container) => node.toLocal(global),
    };
    c.emit(type as 'pointerdown', e as never);
  }
}

interface Spot {
  sig: string;
  x: number;
  y: number;
}

export class FocusNav {
  /** The gold ring, drawn over the screens. */
  readonly ring = new Graphics();
  private focus: Container | null = null;
  private shown = false;
  private last: Spot | null = null;
  /** Where the ring last stood on each screen or panel, to come back to it. */
  private readonly memory = new Map<string, Spot>();
  private clock = 0;
  private drawn = '';

  constructor(
    /** Everything on screen: the controls are found under it. */
    private readonly root: Container,
    /** Where the ring is drawn; kept the topmost child of it. */
    private readonly layer: Container,
    private readonly size: () => { width: number; height: number },
    private readonly screen: () => NavScreen | null,
  ) {
    this.ring.visible = false;
    this.ring.eventMode = 'none';
    this.ring.label = 'focusRing';
    layer.addChild(this.ring);
  }

  /** Whether the ring is up. */
  get showing(): boolean {
    return this.shown;
  }

  /** The control the ring is on, while it is up. */
  get current(): Container | null {
    return this.shown ? this.focus : null;
  }

  /** A key reached the game (the pad's buttons come as keys too). */
  key(code: string, repeat: boolean): void {
    const s = this.screen();
    if (!s) return;
    if ((s.nav?.() ?? 'menu') !== 'menu') {
      this.shown = false;
      return s.key?.(code, repeat);
    }
    const dir = dirOf(code);
    const k = panelKey(code, repeat);
    if (!dir && k !== 'ok' && k !== 'back') return s.key?.(code, repeat);
    const scope = this.scope(s);
    const live = this.focus !== null && scope.controls.includes(this.focus);
    if (dir) {
      if (!this.shown || !live) return this.show(scope);
      const adjust = (dir === 'left' || dir === 'right') && adjusterOf(this.focus!);
      if (adjust) return adjust(dir === 'left' ? -1 : 1);
      const i = nextFocus(boxOf(this.focus!), scope.controls.map(boxOf), dir);
      if (i >= 0) this.set(scope.controls[i], scope.key);
      return;
    }
    if (k === 'ok') {
      if (this.shown && live) return pressControl(this.focus!);
      if (s.key) return s.key(code, repeat);
      return this.show(scope);
    }
    // the way back: the panel's Back, else the screen's own (results, the pause panel)
    const back = [...scope.controls].reverse().find(isBack);
    if (back) return pressControl(back);
    s.key?.(code, repeat);
  }

  /** A touch or a click: the ring goes until the next arrow. */
  pointer(): void {
    this.shown = false;
    this.ring.visible = false;
  }

  /** Follows the control the ring is on (a panel sliding in, a screen drawn anew) and breathes. */
  update(dt: number): void {
    this.clock += dt;
    const s = this.screen();
    if (!this.shown || !s || (s.nav?.() ?? 'menu') !== 'menu') {
      this.ring.visible = false;
      return;
    }
    const scope = this.scope(s);
    if (!this.focus || !scope.controls.includes(this.focus)) this.refocus(scope);
    if (!this.focus) {
      this.ring.visible = false;
      return;
    }
    const layer = this.layer;
    if (layer.children[layer.children.length - 1] !== this.ring) layer.addChild(this.ring);
    const b = boxOf(this.focus);
    const p = layer.toLocal({ x: b.x, y: b.y });
    const q = layer.toLocal({ x: b.x + b.w, y: b.y + b.h });
    const key = `${p.x.toFixed(1)},${p.y.toFixed(1)},${q.x.toFixed(1)},${q.y.toFixed(1)}`;
    if (key !== this.drawn) {
      this.drawn = key;
      const w = q.x - p.x + 2 * RING_PAD;
      const h = q.y - p.y + 2 * RING_PAD;
      this.ring.clear()
        .roundRect(p.x - RING_PAD, p.y - RING_PAD, w, h, Math.min(36, h / 2)).stroke({ color: COLORS.outline, width: RING_WIDTH + 6 })
        .roundRect(p.x - RING_PAD, p.y - RING_PAD, w, h, Math.min(36, h / 2)).stroke({ color: COLORS.gold, width: RING_WIDTH });
    }
    this.ring.visible = true;
    // a slow breath, still under reduced motion
    this.ring.alpha = motionInstant() ? 1 : 0.8 + 0.2 * Math.cos(this.clock * Math.PI * 2 * 0.8);
    this.last = { sig: sigOf(this.focus), x: b.x + b.w / 2, y: b.y + b.h / 2 };
    this.memory.set(scope.key, this.last);
  }

  private scope(s: NavScreen): { controls: Container[]; key: string } {
    const { width, height } = this.size();
    const { controls, blocker } = scanControls(this.root, width, height, this.ring);
    const panel = blocker && controls.length ? sigOf(controls[0]) : '';
    return { controls, key: `${s.constructor.name}|${panel}` };
  }

  private show(scope: { controls: Container[]; key: string }): void {
    this.shown = true;
    if (!this.focus || !scope.controls.includes(this.focus)) this.refocus(scope);
    this.update(0);
  }

  private set(c: Container, scopeKey: string): void {
    this.focus = c;
    const b = boxOf(c);
    this.last = { sig: sigOf(c), x: b.x + b.w / 2, y: b.y + b.h / 2 };
    this.memory.set(scopeKey, this.last);
  }

  /** The ring's control is gone: the same one drawn anew, else where it last stood on this screen or panel, else Play, else the biggest. */
  private refocus(scope: { controls: Container[]; key: string }): void {
    const { controls } = scope;
    this.focus = null;
    if (!controls.length) return;
    const boxes = controls.map(boxOf);
    for (const spot of [this.last, this.memory.get(scope.key)]) {
      if (!spot) continue;
      const same = controls.map((c, i) => [c, i] as const).filter(([c]) => sigOf(c) === spot.sig);
      if (same.length) {
        const i = nearest(spot.x, spot.y, same.map(([, i]) => boxes[i]));
        return this.set(same[i][0], scope.key);
      }
    }
    const play = controls.find((c) => c.label === 'play');
    this.set(play ?? controls[largest(boxes)], scope.key);
  }
}
