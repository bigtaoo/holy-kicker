import { Container, Graphics, type Text } from 'pixi.js';
import { lockedLook } from '../hud/buildBar';
import { RAIL_HIT, RAIL_R, RAIL_TEXT_W } from './lobbyLayout';
import { BADGE } from './playCard';
import { badge, dot } from '../widgets/badges';
import { COLORS, shade } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import { playTap } from '../widgets/button';

// The round buttons down the Play tab's two sides (docs/design.md "Lobby layout"): Patrol and
// Tasks on the left, the daily challenge and the welcome gift on the right. Every one is the same
// light badge with its picture, its name under it and a short line under that, so the side things
// read as one quiet family and PLAY stays the only loud button on the screen.

const TEXT_W = RAIL_TEXT_W;
const LIP = 10;

export interface RailOptions {
  icon: Container | null;
  name: string;
  /** The short line under the name (time left, what is ready); empty for none. */
  sub?: string;
  /** A saffron ring: something here wants the player now. */
  lit?: boolean;
  /** Greyed: locked, or done for today. */
  dim?: boolean;
  /** A red dot that asks for a look (a challenge not played yet); one at a time in the lobby. */
  dot?: boolean;
  /** Things to collect here: a red badge with the count (meta/waiting.ts), always shown. */
  count?: number;
}

export interface Rail {
  view: Container;
  /** The line under the name, for a live countdown. */
  sub: Text;
  dot: Graphics;
  /** The badge for `count`; shown or hidden live (the patrol filling up). */
  badge: Container;
}

export function railButton(o: RailOptions, onTap: () => void): Rail {
  const view = new Container();
  const fill = o.dim ? BADGE.off : BADGE.fill;
  const base = new Graphics()
    .circle(0, LIP + 6, RAIL_R).fill({ color: 0x000000, alpha: 0.3 })
    .circle(0, LIP, RAIL_R).fill(shade(fill, -0.35)).stroke({ color: COLORS.outline, width: 7 });
  const top = new Container();
  const face = new Graphics().circle(0, 0, RAIL_R).fill(fill).stroke({ color: o.lit ? COLORS.saffron : COLORS.outline,
    width: o.lit ? 9 : 7 });
  face.circle(0, 0, RAIL_R - 14).stroke({ color: shade(fill, -0.12), width: 3 });
  top.addChild(face);
  if (o.icon) {
    if (o.dim) lockedLook(o.icon);
    top.addChild(o.icon);
  }
  const stroke = { stroke: { color: COLORS.outline, width: 9 } };
  const name = fit(label(o.name, 48, o.dim ? COLORS.dim : COLORS.text, stroke), TEXT_W);
  name.y = RAIL_R + LIP + 30;
  const sub = fit(label(o.sub ?? '', 48, o.lit ? COLORS.saffron : COLORS.text, stroke), TEXT_W);
  sub.y = name.y + 52;
  const d = dot(RAIL_R * 0.7, -RAIL_R * 0.7);
  d.visible = !!o.dot;
  // one thing waiting is a plain dot; it stays hidden when the count is 0 until shown live
  const b = badge(RAIL_R * 0.7, -RAIL_R * 0.7, Math.max(1, o.count ?? 0));
  b.visible = (o.count ?? 0) > 0;
  top.addChild(d, b);
  view.addChild(base, top, name, sub);
  view.eventMode = 'static';
  view.cursor = 'pointer';
  // the badge's circle, and the labels' band under it (not beside the badge, where a portrait event card stands)
  view.hitArea = {
    contains: (x: number, y: number) => x * x + y * y <= RAIL_HIT ** 2 || (Math.abs(x) <= TEXT_W / 2 && y > RAIL_R && y <= sub.y + 28),
  };
  let down = false;
  const press = (on: boolean) => (top.y = on ? LIP * 0.7 : 0);
  view.on('pointerdown', () => {
    down = true;
    press(true);
  });
  const reset = () => {
    down = false;
    press(false);
  };
  view.on('pointerupoutside', reset);
  view.on('pointerleave', reset);
  view.on('pointerup', () => {
    const fire = down;
    reset();
    if (fire) {
      playTap();
      onTap();
    }
  });
  return { view, sub, dot: d, badge: b };
}

/** Resets a rail button's line, keeping it inside the labels' width. */
export function setRailSub(r: Rail, text: string): void {
  r.sub.scale.set(1);
  r.sub.text = text;
  fit(r.sub, TEXT_W);
}
