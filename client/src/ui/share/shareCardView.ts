import { Container, Graphics, Sprite } from 'pixi.js';
import { formatAmount, t } from '../../i18n';
import { chapterName } from '../../i18n/chapterName';
import { evolvedIcon, iconSprite, type IconSheet } from '../hud/buildBar';
import { clockTenths } from '../hud/clearTime';
import { COLORS, shade } from '../widgets/colors';
import { panel } from '../widgets/panel';
import { starRow } from '../widgets/stars';
import { fit, label } from '../widgets/text';
import { CARD_H, CARD_W, dayLabel, shareCardLayout, type Box, type ShareCard } from './shareCard';

// The share card drawn (shareCard.ts places its parts): the night behind a lacquer panel, the
// game's name and where the run was played, the monk's portrait beside the wave reached, the time
// and the enemies defeated on two talisman tiles, the three biggest sources of damage, the day and
// the site. 1080 x 1350, its origin top left; the preview shows it scaled, the picture is it at 1:1.

/** The place line: the chapter (and Hard), or the challenge, or the arena. */
export function placeOf(card: ShareCard): string {
  if (card.kind === 'daily') return t('challenge.title');
  if (card.kind === 'weekly') return t('weekly.title');
  if (card.kind === 'arena') return t('arena.title');
  return card.hard ? `${chapterName(card.chapter)} · ${t('lobby.hard')}` : chapterName(card.chapter);
}

/** The verdict over the wave: a chapter's own words for a clear, the same "Run over" for any loss. */
export function verdictOf(card: ShareCard): string {
  if (!card.won) return t('results.fallen');
  if (card.kind !== 'chapter') return t('shareCard.won');
  return t(card.hard ? 'results.hardCleared' : 'results.cleared');
}

export function shareCardView(card: ShareCard, icons: IconSheet): Container {
  const l = shareCardLayout(card);
  const c = new Container();
  c.addChild(new Graphics().rect(0, 0, CARD_W, CARD_H).fill(COLORS.bg));
  const frame = panel(l.frame.w, l.frame.h);
  frame.position.set(l.frame.x + l.frame.w / 2, l.frame.y + l.frame.h / 2);
  c.addChild(frame);
  const at = <T extends Container>(v: T, x: number, y: number): T => {
    v.position.set(x, y);
    c.addChild(v);
    return v;
  };
  const textW = l.frame.w - 140;
  at(fit(label(t('shareCard.game'), l.title.size, COLORS.saffron, { stroke: { color: COLORS.outline, width: 10 } }, true), textW),
    l.title.x, l.title.y);
  at(fit(label(placeOf(card), l.place.size, COLORS.text), textW), l.place.x, l.place.y);

  // the portrait in a gold-rimmed disc
  const { portrait: p } = l;
  at(new Graphics().circle(0, 0, p.d / 2).fill(shade(COLORS.bg, 0.08)).stroke({ color: COLORS.trim, width: 10 }), p.x, p.y);
  const hero = iconSprite(icons, `monk_${card.monk}`, p.d * 0.82) ?? iconSprite(icons, 'monk_kicker', p.d * 0.82);
  if (hero) at(hero, p.x, p.y);

  const colW = l.frame.x + l.frame.w - 70 - (p.x + p.d / 2) - 20;
  at(fit(label(verdictOf(card), l.verdict.size, card.won ? COLORS.saffron : COLORS.text, {}, true), colW), l.verdict.x, l.verdict.y);
  at(
    label(formatAmount(card.wave), l.wave.size, card.won ? COLORS.gold : COLORS.text, { stroke: { color: COLORS.outline, width: 14 } },
      true),
    l.wave.x,
    l.wave.y,
  );
  at(fit(label(t('results.waves'), l.caption.size, COLORS.dim, {}, true), colW), l.caption.x, l.caption.y);
  if (l.stars) at(starRow(card.stars, l.stars.size), l.stars.x, l.stars.y);

  const [time, kills] = l.tiles;
  c.addChild(tile(time, t('shareCard.time'), clockTenths(card.tenths)), tile(kills, t('shareCard.kills'), formatAmount(card.kills)));

  if (l.spellsHead) at(fit(label(t('shareCard.top'), l.spellsHead.size, COLORS.dim), textW), l.spellsHead.x, l.spellsHead.y);
  card.spells.forEach((s, i) => {
    const spot = l.spells[i];
    // the evolved ones on a gold disc, as the build bar marks them
    at(
      new Graphics().circle(0, 0, spot.size * 0.62).fill(shade(COLORS.bg, 0.1)).stroke({ color: s.evolved ? COLORS.gold : COLORS.trim,
        width: s.evolved ? 9 : 5 }),
      spot.x,
      spot.y,
    );
    const icon: Sprite | null = s.evolved ? evolvedIcon(icons, s.id, spot.size) : iconSprite(icons, s.id, spot.size);
    if (icon) at(icon, spot.x, spot.y);
    at(label(`${s.share}%`, 44, s.evolved ? COLORS.gold : COLORS.text), spot.x, spot.labelY);
  });

  const date = at(label(dayLabel(card.day), l.date.size, COLORS.dim), l.date.x, l.date.y);
  date.anchor.set(l.date.anchor, 0.5);
  if (l.site && card.site) {
    const site = at(fit(label(card.site, l.site.size, COLORS.trim), textW / 2), l.site.x, l.site.y);
    site.anchor.set(1, 0.5);
  }
  return c;
}

/** A talisman tile: its name over its value. */
function tile(b: Box, name: string, value: string): Container {
  const c = new Container();
  c.position.set(b.x + b.w / 2, b.y + b.h / 2);
  c.addChild(panel(b.w, b.h, COLORS.panelLocked, 22, null));
  const n = fit(label(name, 44, COLORS.dim), b.w - 40);
  n.y = -b.h / 2 + 42;
  const v = fit(label(value, 64, COLORS.text, {}, true), b.w - 40);
  v.y = 22;
  c.addChild(n, v);
  return c;
}
