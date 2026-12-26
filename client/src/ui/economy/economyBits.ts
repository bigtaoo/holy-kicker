import { Graphics } from 'pixi.js';
import { t, type Key } from '../../i18n';
import { daysLeft, isOn, type EventDef } from '../../meta/events';
import { TEMPLE } from '../widgets/palette';

// The small pieces of the economy's panels that the lobby itself shows (the rails, the event's
// card, the shop's refill line) or that the results do. The panels come with the lobby's later
// parts (lobbyKit.ts), so nothing here may import one.

/** Hours as "3h 12m". */
export function hoursText(hours: number): string {
  const h = Math.floor(hours);
  return t('patrol.time', { h, m: Math.floor((hours - h) * 60) });
}

/** Title `rank`'s name (1 for the first). */
export function lampTitle(rank: number): string {
  return t(`lamps.titles.t${rank}` as Key);
}

/** The line under the count: days left while it runs, days left to claim once it ended. */
export function eventDaysLine(e: EventDef, now: number): string {
  const n = daysLeft(e, now);
  if (isOn(e, now)) return n > 0 ? t('event.endsIn', { n }) : t('event.lastDay');
  return n > 0 ? t('event.claimFor', { n }) : t('event.claimLast');
}

/** The chest icon an opened haul came out of, from what the lobby reported, or null (a patrol). */
export function haulChest(p: Readonly<Record<string, unknown>>): string | null {
  if (p.item === 'chest') return p.kind === 'copper' ? 'chest' : `chest_${String(p.kind)}`;
  if (p.what === 'gift') return 'chest_free';
  if (p.what === 'progressChest' || p.what === 'stageChest') return 'chest';
  return null;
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
