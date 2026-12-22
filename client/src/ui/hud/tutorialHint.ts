import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import type { Dir8 } from './gatherNudge';
import type { TutorialStep } from './tutorial';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import { keyName } from '../panels/controlNames';

// The first run's hint, drawn low on the screen under the fight (tutorial.ts says which step).
// The move step shows how to move on this device: on a touch screen a finger tracing a sideways
// figure eight ("drag anywhere": any way, not only left and right); on a desktop the arrow keys pressed in turn, with the mouse as the
// small second line: the hero follows a hovering mouse (game/hoverSteer.ts), no click or drag. In a portal's
// iframe the keys only reach the game after a click in it, so until then the hint shows what works already, a
// mouse pointer tracing the eight (or a click, for the kick), with the click that brings the keys as the small
// line; it turns to the keys the moment they reach the game. The gather step is no tutorial step but a
// nudge for a hero standing still among gems (gatherNudge.ts), on the same line, showing the
// way to the most of them: the key or two for that way pressed again and again, or the finger
// dragging that way. The kick step (kickHint.ts) is no tutorial step either: once the Holy Kick
// is charged, its key (Space unless rebound) pressed again and again, or a finger tapping.

/** A line the HUD shows low on the screen: a tutorial step, the gather nudge or the kick's hint. */
export type HintStep = TutorialStep | 'gather' | 'kick';

/**
 * How far down the screen the hint's line sits (a share of its height). The steps with a picture over the line sit
 * higher, but on a wide screen, which is short, low enough to keep the picture off the hero and his health bar.
 */
export function hintLine(step: HintStep, wide: boolean): number {
  return step !== 'move' && step !== 'gather' && step !== 'kick' ? 0.88 : wide ? 0.84 : 0.78;
}

/** The arrow keys in the order the hint presses them, and how long each stays down. */
export const KEY_ORDER = ['up', 'right', 'down', 'left'] as const;
export type ArrowKey = (typeof KEY_ORDER)[number];
export const KEY_HOLD = 0.45;

/** The keys that walk the hero `dir` (an eighth of the circle, 0 right, clockwise). */
export function dirKeys(dir: Dir8): ArrowKey[] {
  const ways: ArrowKey[][] = [['right'], ['right', 'down'], ['down'], ['down', 'left'], ['left'], ['left', 'up'], ['up'], ['up', 'right']];
  return ways[dir];
}

/** The key the hint holds down `clock` seconds in. */
export function litKey(clock: number): ArrowKey {
  return KEY_ORDER[Math.floor(Math.max(0, clock) / KEY_HOLD) % KEY_ORDER.length];
}

/** The figure eight's half width and half height, and the seconds one loop takes. */
export const EIGHT = { w: 150, h: 70, loop: 2.8 };

/** Where the finger is on the sideways eight `clock` seconds in: a 1:2 Lissajous curve through the middle. */
export function eightAt(clock: number): { x: number; y: number } {
  const a = (clock / EIGHT.loop) * 2 * Math.PI;
  return { x: EIGHT.w * Math.sin(a), y: EIGHT.h * Math.sin(2 * a) };
}

const KEY = 112;
const GAP = 14;
/** Where each key sits in the cluster (in keys), and the way its arrow points (radians). */
const KEYS: Record<ArrowKey, { col: number; row: number; turn: number }> = {
  up: { col: 0, row: 0, turn: 0 },
  left: { col: -1, row: 1, turn: -Math.PI / 2 },
  down: { col: 0, row: 1, turn: Math.PI },
  right: { col: 1, row: 1, turn: Math.PI / 2 },
};

export interface TutorialHint {
  view: Container;
  /** Animates the hint at `clock` seconds. */
  update(clock: number): void;
}

/**
 * The hint for `step` (not 'done'), `width` wide; on a desktop `keys` says whether the keys reach the game
 * now; `dir` is the gather nudge's way, `kickKey` the kick's key code.
 */
export function tutorialHint(step: HintStep, width: number, keys: (() => boolean) | null, dir: Dir8 = 2, kickKey = 'Space'): TutorialHint {
  const view = new Container();
  view.eventMode = 'none';
  if (keys) return byReach(view, keys, () => keyHint(step, width, dir, kickKey), () => mouseHint(step, width, dir));
  if (step === 'kick') return tapHint(view, width, t('tutorial.kickTap'));
  addLines(view, width, [lineOf(step) ?? t('tutorial.move')]);
  if (step === 'gather') return dragging(view, dir, finger());
  return step === 'move' ? swaying(view, finger()) : { view, update() {} };
}

/** The line of a step that reads the same on every device; null for the move step. */
function lineOf(step: HintStep): string | null {
  return step === 'move' ? null : t(step === 'auto' ? 'tutorial.auto' : step === 'gather' ? 'tutorial.gather' : 'tutorial.gems');
}

/** One hint while the keys reach the game and another while they do not, turning as that changes. */
function byReach(view: Container, reach: () => boolean, keys: () => TutorialHint, mouse: () => TutorialHint): TutorialHint {
  const [on, off] = [keys(), mouse()];
  view.addChild(on.view, off.view);
  const update = (clock: number) => {
    const now = reach();
    on.view.visible = now;
    off.view.visible = !now;
    (now ? on : off).update(clock);
  };
  update(0);
  return { view, update };
}

function keyHint(step: HintStep, width: number, dir: Dir8, kickKey: string): TutorialHint {
  const view = new Container();
  if (step === 'kick') return pressHint(view, width, kickKey);
  const line = lineOf(step);
  addLines(view, width, line ? [line] : [t('tutorial.keys'), t('tutorial.mouse')]);
  if (step === 'gather') return arrowKeys(view, (clock) => (Math.floor(clock / KEY_HOLD) % 2 === 0 ? dirKeys(dir) : []));
  return step === 'move' ? arrowKeys(view, (clock) => [litKey(clock)]) : { view, update() {} };
}

/** What a desktop can do before the keys reach the game: the mouse steers and a click kicks. */
function mouseHint(step: HintStep, width: number, dir: Dir8): TutorialHint {
  const view = new Container();
  if (step === 'kick') return tapHint(view, width, t('tutorial.kickClick'));
  const line = lineOf(step);
  addLines(view, width, line ? [line] : [t('tutorial.hover'), t('tutorial.click')]);
  if (step === 'gather') return dragging(view, dir, pointer());
  return step === 'move' ? swaying(view, pointer()) : { view, update() {} };
}

/** The hint's words: the first line large, a second small and saffron. */
function addLines(view: Container, width: number, lines: string[]): void {
  lines.forEach((text, i) => {
    const l = fit(label(text, i === 0 ? 60 : 48, i === 0 ? COLORS.text : COLORS.saffron, { stroke: { color: COLORS.outline, width: 10 } }),
      width - 80);
    l.y = i * 80;
    view.addChild(l);
  });
}

/** A fingertip, as the touch hints draw it. */
function finger(): Graphics {
  return new Graphics().circle(0, 0, 46).fill({ color: COLORS.text, alpha: 0.85 }).stroke({ color: COLORS.outline, width: 8 });
}

/** A mouse pointer, its tip at the origin. */
function pointer(): Graphics {
  return new Graphics().poly([0, 0, 0, 92, 21, 72, 36, 106, 55, 98, 40, 65, 68, 65]).fill(COLORS.text).stroke({ color: COLORS.outline,
    width: 8, join: 'round' });
}

/** The kick's `line` under a finger tapping again and again (a click looks the same). */
function tapHint(view: Container, width: number, line: string): TutorialHint {
  addLines(view, width, [line]);
  const pad = new Container();
  pad.y = -150;
  const ring = new Graphics().circle(0, 0, 60).stroke({ color: COLORS.saffron, width: 8 });
  const hand = finger();
  pad.addChild(ring, hand);
  view.addChild(pad);
  const update = (clock: number) => {
    const k = (clock % 0.9) / 0.9;
    hand.scale.set(k < 0.2 ? 1 - k : 0.8 + Math.min(0.2, k - 0.2));
    ring.scale.set(1 + k * 0.9);
    ring.alpha = k < 0.2 ? 0 : 1 - k;
  };
  update(0);
  return { view, update };
}

/** The kick's line under its key, pressed again and again. */
function pressHint(view: Container, width: number, key: string): TutorialHint {
  addLines(view, width, [t('tutorial.kickKey', { key: keyName(key) })]);
  const name = keyName(key);
  const w = Math.max(KEY * 3, name.length * 34 + 80);
  const cap = (pressed: boolean) => {
    const c = new Container();
    if (!pressed) c.addChild(new Graphics().roundRect(-w / 2, -KEY / 2 + 10, w, KEY, 20).fill(COLORS.outline));
    c.addChild(
      new Graphics().roundRect(-w / 2, -KEY / 2, w, KEY, 20).fill(pressed ? COLORS.saffron : COLORS.panel).stroke({ color: COLORS.outline,
        width: 8 }),
    );
    const n = label(name, 48, pressed ? COLORS.outline : COLORS.text);
    c.addChild(n);
    return c;
  };
  const up = cap(false);
  const down = cap(true);
  up.y = -110 - KEY / 2;
  down.y = up.y + 8;
  view.addChild(up, down);
  const update = (clock: number) => {
    const pressed = Math.floor(clock / KEY_HOLD) % 2 === 1;
    up.visible = !pressed;
    down.visible = pressed;
  };
  update(0);
  return { view, update };
}

/** `hand` (a finger or the mouse) dragging from the track's middle out the way `dir` points, again and again. */
function dragging(view: Container, dir: Dir8, hand: Graphics): TutorialHint {
  const turn = (dir * Math.PI) / 4;
  const pad = new Container();
  pad.y = -200;
  pad.addChild(
    new Graphics().circle(0, 0, 150).fill({ color: COLORS.text, alpha: 0.12 }).stroke({ color: COLORS.text, width: 6, alpha: 0.35 }),
    new Graphics().roundRect(0, -6, 150, 12, 6).fill({ color: COLORS.text, alpha: 0.35 }),
  );
  pad.children[1].rotation = turn;
  pad.addChild(hand);
  view.addChild(pad);
  const update = (clock: number) => {
    const k = Math.min(1, (clock % 1.1) / 0.7);
    const d = 120 * (1 - (1 - k) * (1 - k));
    hand.position.set(Math.cos(turn) * d, Math.sin(turn) * d);
  };
  update(0);
  return { view, update };
}

/** `hand` (a finger or the mouse) tracing the sideways eight over its track, round and round. */
function swaying(view: Container, hand: Graphics): TutorialHint {
  const pad = new Container();
  pad.y = -200;
  const track = new Graphics();
  for (let i = 0; i <= 64; i++) {
    const p = eightAt((i / 64) * EIGHT.loop);
    if (i === 0) track.moveTo(p.x, p.y);
    else track.lineTo(p.x, p.y);
  }
  track.stroke({ color: COLORS.text, width: 12, alpha: 0.35, cap: 'round', join: 'round' });
  pad.addChild(track, hand);
  view.addChild(pad);
  const update = (clock: number) => {
    const p = eightAt(clock);
    hand.position.set(p.x, p.y);
  };
  update(0);
  return { view, update };
}

function arrowKeys(view: Container, lit: (clock: number) => readonly ArrowKey[]): TutorialHint {
  const cluster = new Container();
  cluster.y = -110 - 2 * KEY - GAP;
  const caps = new Map<ArrowKey, { up: Container; down: Container }>();
  for (const key of KEY_ORDER) {
    const { col, row, turn } = KEYS[key];
    const at = { x: col * (KEY + GAP), y: row * (KEY + GAP) + KEY / 2 };
    const up = keyCap(turn, false);
    const down = keyCap(turn, true);
    up.position.set(at.x, at.y);
    down.position.set(at.x, at.y + 8);
    cluster.addChild(up, down);
    caps.set(key, { up, down });
  }
  view.addChild(cluster);
  const update = (clock: number) => {
    const down = lit(clock);
    for (const [key, cap] of caps) {
      cap.up.visible = !down.includes(key);
      cap.down.visible = down.includes(key);
    }
  };
  update(0);
  return { view, update };
}

/** One key: a raised cap with its arrow, or pressed down and lit in saffron. */
function keyCap(turn: number, pressed: boolean): Container {
  const cap = new Container();
  const h = KEY / 2;
  if (!pressed) cap.addChild(new Graphics().roundRect(-h, -h + 10, KEY, KEY, 20).fill(COLORS.outline));
  cap.addChild(
    new Graphics().roundRect(-h, -h, KEY, KEY, 20).fill(pressed ? COLORS.saffron : COLORS.panel).stroke({ color: COLORS.outline,
      width: 8 }),
  );
  const arrow = new Graphics().poly([0, -28, 26, 14, -26, 14]).fill(pressed ? COLORS.outline : COLORS.text);
  arrow.rotation = turn;
  cap.addChild(arrow);
  return cap;
}
