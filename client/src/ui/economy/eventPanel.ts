import { Container, Graphics } from 'pixi.js';
import { formatAmount, t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { daysLeft, eventStepCopper, eventStepDye, eventWaiting, isOn, type EventDef, type EventProgress } from '../../meta/events';
import type { SaveData } from '../../meta/save';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { dyeDisc, dyeName } from '../panels/dyePanel';
import { isWideFrame } from '../hud/hudLayout';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { meter } from '../widgets/meter';
import { fit, label } from '../widgets/text';

// A lantern track's panel (meta/events.ts): the lanterns earned, the days left (or, once the event
// ended, the days its rewards can still be claimed), how runs earn them and how many today, the
// ten steps as tiles, and one Claim for every step reached. Builder only, like giftPanel.ts: the
// claiming lives in the lobby.

export interface EventPanelActions {
  claim: () => void;
  close: () => void;
}

const TILE_H = 180;
/** A portrait box: two lines of five tiles. A landscape frame is too short for that: one line of ten. */
const TALL = { boxW: 960, boxH: 1300, cols: 5 };
const WIDE = { boxW: 1920, boxH: 1000, cols: 10 };

/**
 * What step `i` pays, as the icon to draw (`dye:<id>` for a dye's disc) and the amount under it (as the
 * merit path's tiles); a `claimed` dye step still shows its dye, not the jade it would pay now.
 */
export function stepPay(save: SaveData, i: number, claimed = false): [string, string] {
  const s = BALANCE.events.templates.lanterns.steps[i];
  const dye = eventStepDye(save, i, undefined, claimed);
  if (dye >= 0) return [`dye:${BALANCE.dyes.list[dye].id}`, dyeName(BALANCE.dyes.list[dye].id)];
  if (s.drops) return ['chest', `×${s.drops}`];
  if (s.jade) return ['jade', formatAmount(s.jade)];
  return ['copper', formatAmount(eventStepCopper(save, i))];
}

/** The line under the count: days left while it runs, days left to claim once it ended. */
export function eventDaysLine(e: EventDef, now: number): string {
  const n = daysLeft(e, now);
  if (isOn(e, now)) return n > 0 ? t('event.endsIn', { n }) : t('event.lastDay');
  return n > 0 ? t('event.claimFor', { n }) : t('event.claimLast');
}

export function eventPanel(save: SaveData, e: EventDef, p: EventProgress, now: number, w: number, h: number, icons: IconSheet,
  a: EventPanelActions): Container {
  const L = BALANCE.events.templates.lanterns;
  const root = new Container();
  root.addChild(backdrop(w, h));
  const box = new Container();
  box.position.set(w / 2, h / 2);
  const wide = isWideFrame({ w, h });
  const { boxW, boxH, cols } = wide ? WIDE : TALL;
  const top = -boxH / 2;
  box.addChild(panel(boxW, boxH));

  const title = fit(label(t(`event.${e.template}.name`), 64, COLORS.saffron), boxW - 80);
  title.y = top + 80;
  const count = new Container();
  const n = label(t('event.lanterns.points', { n: formatAmount(p.points) }), 56, COLORS.gold);
  const glyph = lanternGlyph(72);
  glyph.x = -n.width / 2 - 10;
  n.x = glyph.width / 2 + 10;
  count.addChild(glyph, n);
  count.y = top + 195;
  const days = fit(label(eventDaysLine(e, now), 48, isOn(e, now) ? COLORS.text : COLORS.saffron), boxW - 80);
  days.y = top + 275;
  const earn = fit(label(t('event.earn', { wave: L.perWave, clear: L.clearBonus, hard: L.hardPercent / 100 }), 48, COLORS.dim), boxW - 80);
  earn.y = top + 345;
  box.addChild(title, count, days, earn);
  if (isOn(e, now)) {
    const today = fit(label(t('event.today', { n: p.today, cap: L.dayCap }), 48, COLORS.dim), boxW - 80);
    today.y = top + 410;
    box.addChild(today);
  }

  const pitch = Math.min(200, (boxW - 60) / cols);
  const tileW = pitch - 16;
  L.steps.forEach((step, i) => {
    const claimed = (p.claimed & (1 << i)) !== 0;
    const reached = step.at <= p.points;
    const lit = reached && !claimed;
    const tile = new Container();
    tile.position.set((i % cols - (cols - 1) / 2) * pitch, top + 560 + Math.floor(i / cols) * (TILE_H + 10));
    tile.addChild(panel(tileW, TILE_H, lit ? COLORS.saffron : COLORS.panelLocked, 20));
    const at = fit(label(formatAmount(step.at), 48, lit ? COLORS.text : COLORS.dim), tileW - 20);
    at.y = -54;
    const [icon, amount] = stepPay(save, i, claimed);
    const sprite = icon.startsWith('dye:') ? dyeDisc(icon.slice(4), 32) : iconSprite(icons, icon, 64);
    if (sprite) {
      sprite.y = 2;
      tile.addChild(sprite);
    }
    const tint = lit ? COLORS.text : icon === 'jade' ? COLORS.jade : icon === 'copper' ? COLORS.copper : COLORS.text;
    const pays = fit(label(amount, 48, tint), tileW - 20);
    pays.y = 56;
    tile.addChild(at, pays);
    if (claimed) tile.alpha = 0.4;
    box.addChild(tile);
  });

  const y = top + boxH - 280;
  const waiting = eventWaiting(p).length;
  const next = L.steps.find((s) => s.at > p.points);
  if (waiting > 0) {
    const b = button(t('merit.claim', { n: waiting }), 760, 120, a.claim, { fill: COLORS.saffron, size: 48 });
    b.y = y;
    box.addChild(b);
  } else if (next && isOn(e, now)) {
    const prev = [...L.steps].reverse().find((s) => s.at <= p.points)?.at ?? 0;
    const gauge = meter(640, (p.points - prev) / (next.at - prev), COLORS.saffron);
    gauge.view.y = y - 30;
    const text = label(t('merit.next', { n: formatAmount(next.at) }), 48, COLORS.dim);
    text.y = y + 30;
    box.addChild(gauge.view, text);
  } else {
    const done = fit(label(next ? t('event.over') : t('merit.done'), 48, COLORS.dim), boxW - 80);
    done.y = y;
    box.addChild(done);
  }
  const back = button(t('common.back'), 400, 110, a.close, { fill: COLORS.panelLocked });
  back.y = top + boxH - 110;
  box.addChild(back);
  root.addChild(box);
  return root;
}

/**
 * A paper lantern `size` tall, drawn rather than cut so it needs no sheet frame: a red body with
 * two ribs, gold caps, a cord and a tassel, a thick outline and one hard shadow (docs/art-direction.md).
 */
export function lanternGlyph(size: number): Graphics {
  const s = size / 140;
  const ink = { color: TEMPLE.outline, width: 7 * s };
  const g = new Graphics();
  g.moveTo(0, -70 * s).lineTo(0, -50 * s).stroke(ink);
  g.ellipse(0, 0, 50 * s, 42 * s).fill(TEMPLE.vermilion);
  // the cel shadow: the lower right of the body a step darker
  g.ellipse(10 * s, 8 * s, 40 * s, 34 * s).fill(TEMPLE.inkRed);
  g.ellipse(-6 * s, -4 * s, 40 * s, 36 * s).fill(TEMPLE.vermilion);
  g.ellipse(0, 0, 50 * s, 42 * s).stroke(ink);
  g.ellipse(0, 0, 22 * s, 42 * s).stroke({ color: TEMPLE.inkRed, width: 5 * s });
  for (const cy of [-46, 40])
    g.roundRect(-26 * s, cy * s, 52 * s, 12 * s, 4 * s).fill(TEMPLE.goldLeaf).stroke({ color: TEMPLE.outline, width: 5 * s });
  g.moveTo(0, 52 * s).lineTo(0, 70 * s).stroke({ color: TEMPLE.goldLeaf, width: 8 * s, cap: 'round' });
  return g;
}
