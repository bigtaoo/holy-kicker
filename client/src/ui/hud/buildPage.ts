import { Container, Graphics, type Text } from 'pixi.js';
import { t } from '../../i18n';
import { COLORS, shade } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import { TEMPLE } from '../widgets/palette';
import { beadRing } from './beads';
import { evolvedIcon, iconSprite, KIND_RIM, type IconSheet } from './buildBar';
import { KICK_BEADS } from './hudKick';
import type { BuildReview, ReviewRow } from './buildReview';

// The build page (buildReview.ts has its numbers), on the pause panel's Build tab and on the
// results: a row per damage source, its icon, its name (the evolved name once it evolved) over its
// level or "Evolved", its share of the damage as a number over a bar, and the foes it felled; the
// passives with their levels under the rows. Drawn `w` wide, centred on x 0, from y 0 down; `only`
// draws the rows or the passives alone (the landscape results set them in two columns).

const ROW = 124;
const HEAD = 70;
const ICON = 92;
const BAR_H = 22;
const SLOT = shade(COLORS.bg, -0.04);

/** The page and the height it takes. */
export function buildPage(review: BuildReview, icons: IconSheet, w = 840, only?: 'rows' | 'passives'): { view: Container; height: number } {
  const view = new Container();
  const nameX = -w / 2 + ICON + 30;
  const shareX = 30;
  const killsX = w / 2 - 80;
  const shareW = killsX - 80 - shareX - 30;
  const head = (text: string, x: number, width: number) => {
    const l = fit(label(text, 48, COLORS.dim), width, HEAD);
    l.position.set(x, HEAD / 2);
    view.addChild(l);
  };
  let y = 0;
  if (only !== 'passives') {
    head(t('build.damage'), shareX + shareW / 2, shareW + 60);
    head(t('build.kills'), killsX, 160);
    y = HEAD;
  }
  for (const r of only === 'passives' ? [] : review.rows) {
    const row = rowView(r, icons, { w, nameX, nameW: shareX - 30 - nameX, shareX, shareW, killsX });
    row.y = y + ROW / 2;
    view.addChild(row);
    y += ROW;
  }
  if (only !== 'rows' && review.passives.length > 0) {
    if (y > 0) y += 20;
    const title = fit(label(t('build.passives'), 48, COLORS.dim), w, HEAD);
    title.position.set(0, y + HEAD / 2);
    view.addChild(title);
    y += HEAD;
    const step = Math.min(200, w / review.passives.length);
    review.passives.forEach((ps, i) => {
      const x = (i - (review.passives.length - 1) / 2) * step;
      const disc = new Graphics().circle(0, 0, ICON / 2 + 6).fill(SLOT).stroke({ color: KIND_RIM.passive, width: 5 });
      disc.position.set(x, y + ICON / 2 + 6);
      view.addChild(disc);
      const icon = iconSprite(icons, ps.id, ICON - 14);
      if (icon) {
        icon.position.copyFrom(disc.position);
        view.addChild(icon);
      }
      const lv = fit(label(t('run.level', { level: ps.level }), 48), step - 10);
      lv.position.set(x, y + ICON + 50);
      view.addChild(lv);
    });
    y += ICON + 90;
  }
  return { view, height: y };
}

interface Cols {
  w: number;
  nameX: number;
  nameW: number;
  shareX: number;
  shareW: number;
  killsX: number;
}

function rowName(r: ReviewRow): string {
  if (r.kind === 'monk') return t(`monk.${r.id as 'kicker'}.name`);
  if (r.kind === 'kick') return t('build.kick');
  if (r.kind === 'other') return t('build.other');
  if (r.kind === 'map') return t('build.map');
  if (r.evolved) return t(`evolve.${r.id as 'ball'}.name`);
  return r.kind === 'relic' ? t(`relic.${r.id as 'ball'}.name`) : t(`spell.${r.id as 'palm'}.name`);
}

function rowView(r: ReviewRow, icons: IconSheet, c: Cols): Container {
  const row = new Container();
  const rim = r.kind === 'spell'
    ? KIND_RIM.spell
    : r.kind === 'other' || r.kind === 'map'
    ? COLORS.dim
    : r.kind === 'kick'
    ? TEMPLE.vermilion
    : KIND_RIM.relic;
  const iconX = -c.w / 2 + ICON / 2 + 6;
  row.addChild(new Graphics().circle(iconX, 0, ICON / 2 + 6).fill(SLOT).stroke({ color: r.evolved ? COLORS.gold : rim, width: 5 }));
  if (r.kind === 'kick') row.addChild(kickIcon(icons, iconX));
  const id = r.kind === 'monk' ? `monk_${r.id}` : r.id;
  const icon = id ? (r.evolved ? evolvedIcon(icons, id, ICON - 14) : iconSprite(icons, id, ICON - 14)) : null;
  if (icon) {
    icon.x = iconX;
    row.addChild(icon);
  }
  const level = r.kind === 'relic' || r.kind === 'spell' ? (r.evolved ? t('build.evolved') : t('run.level', { level: r.level })) : null;
  row.addChild(left(fit(label(rowName(r), 48), c.nameW, 60), c.nameX, level ? -28 : 0));
  if (level) row.addChild(left(fit(label(level, 48, r.evolved ? COLORS.gold : COLORS.dim), c.nameW, 56), c.nameX, 30));
  row.addChild(left(fit(label(`${r.share}%`, 48), c.shareW, 56), c.shareX, -24));
  const bar = new Graphics().roundRect(c.shareX, 30 - BAR_H / 2, c.shareW, BAR_H, BAR_H / 2).fill(SLOT).stroke({ color: COLORS.outline,
    width: 4 });
  if (r.share > 0)
    bar.roundRect(c.shareX, 30 - BAR_H / 2, Math.max(BAR_H, (c.shareW * r.share) / 100), BAR_H, BAR_H / 2).fill(
      r.evolved ? COLORS.gold : COLORS.saffron,
    );
  row.addChild(bar);
  const kills = fit(label(String(r.kills), 48), 160, 60);
  kills.x = c.killsX;
  row.addChild(kills);
  return row;
}

/** The kick's row icon: the HUD's charge ring in small (hudKick.ts), the ball in a ring of gold beads. */
function kickIcon(icons: IconSheet, x: number): Container {
  const c = new Container();
  c.x = x;
  const ring = ICON / 2 - 9;
  const beads = new Graphics();
  for (const b of beadRing(KICK_BEADS, ring, 7)) beads.circle(b.x, b.y, b.r);
  beads.fill(COLORS.gold).stroke({ color: COLORS.outline, width: 2.5 });
  const ball = iconSprite(icons, 'ball', ICON - 44);
  if (ball) c.addChild(ball);
  c.addChild(beads);
  return c;
}

/** `l` with its left edge at `x`, its middle at `y`. */
function left(l: Text, x: number, y: number): Text {
  l.anchor.set(0, 0.5);
  l.position.set(x, y);
  return l;
}
