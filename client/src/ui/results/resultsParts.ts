import { Container, Graphics, Rectangle, type Text } from 'pixi.js';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import type { Drop } from '../../meta/gear';
import type { Reward } from '../../meta/progress';
import type { RunMiss, RunRank } from '../../net/backend';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { clockTenths, verdict } from '../hud/clearTime';
import type { DownInfo } from '../hud/deathInfo';
import { goalText } from '../hud/downPanel';
import { fallFigures, fallIcon } from '../hud/fallIcons';
import { dropLines, dropName, TIER_COLORS } from '../gear/gearText';
import { ribbon } from './resultsNews';
import { goalShare } from './resultsReveal';
import { stageLine } from './stageLine';
import { reachedWave } from '../shell/run/runSummary';
import { starRow } from '../widgets/stars';
import { COLORS, shade } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import { THEME } from '../../theme';

// The parts of the results screen (ResultsScreen.ts), each a view centred on x 0 with its top at
// y 0 and the height it takes: the header (the title, the wave reached as one big number and a
// badge for the best and the leaderboard), the strip saying what felled the hero and how near the
// next goal was, and the rewards as a row of icons. A newcomer's
// card (Reward.newcomer: no chapter cleared before the run) keeps to the title, the waves, the
// stars and the rewards; the welcome gift's gear joins the drops (`shownDrops`). The rarer news is
// a row of chips (resultsNews.ts).

export type Part = [Container, number];

/**
 * What the results say about the leaderboard: the run's place, or why it has none (RunMiss, or
 * `guest`: a portal guest's runs are on no board); null says nothing (offline, or a run no board counts).
 */
export type RankNote = RunRank | RunMiss | 'guest' | null;

export const MISS = { off: 'results.rankOff', queued: 'results.rankQueued', unverified: 'results.rankUnverified',
  guest: 'results.rankGuest' } as const;

/** One header star's width. */
export const STAR = 90;
/** From the wave number's right edge to the seal's middle (the seal is 104 across, resultsCeremonyView.ts). */
const SEAL_GAP = 84;

/** A rounded pill with `text` in it, `fill` coloured. */
export function pill(text: string, color: number, size = 48): Container {
  const c = new Container();
  const l = label(text, size, color, {}, true);
  l.anchor.set(0.5);
  const w = l.width + 48;
  const h = size + 28;
  c.addChild(new Graphics().roundRect(-w / 2, -h / 2, w, h, h / 2).fill(shade(COLORS.outline, 0.1)).stroke({ color, width: 4 }), l);
  return c;
}

/** The header's view and height, with its star row, record ribbon and seal spot for the ceremony (resultsCeremonyView.ts). */
export type Header = Part & { stars: Container | null; ribbon: Container | null; seal: Container | null };

export function headerPart(r: Reward, waves: number, rank: RankNote, width: number): Header {
  const c = new Container();
  let seal: Container | null = null;
  const out = (h: number, stars: Container | null = null, rib: Container | null = null): Header =>
    Object.assign([c, h] as Part, { stars, ribbon: rib, seal });
  // a won run (a replay too: it may bring a star) is a clear, gold on the first one
  const won = r.stars > 0;
  const name = r.intro
    ? t('results.introDone')
    : won
    ? t(r.stage && !r.firstClear ? 'results.stageCleared' : r.hard ? 'results.hardCleared' : 'results.cleared')
    : t('results.fallen');
  const title = fit(label(name, 72, r.firstClear || r.intro ? COLORS.saffron : COLORS.text), width);
  title.y = 40;
  // the wave reached, as the HUD, the record banner, the lobby and the boards name it; the save keeps the waves cleared
  const { stage } = r;
  const reached = stage ? stage.name : String(reachedWave(waves, r.intro ? waves : BALANCE.waves));
  const big = label(reached, stage ? 150 : 180, r.newBest ? COLORS.gold : COLORS.text, {
    stroke: { color: COLORS.outline, width: 12 },
  });
  big.y = 180;
  const caption = stage
    ? fit(label(t('results.yards', { n: stage.cleared, total: stage.total - 1 }), 48, COLORS.dim), width)
    : label(t('results.waves'), 48, COLORS.dim, {}, true);
  caption.y = 310;
  c.addChild(title, big, caption);
  // a stage has its string of yards between its name and the count
  if (stage) {
    big.y = 146;
    caption.y = 322;
    const line = stageLine(stage);
    line.y = 248;
    c.addChild(line);
  }
  // a clear or a new best is sealed beside the number (docs/art-direction.md section 13; the monk's alone)
  if (THEME !== 'corgi' && !r.intro && (won || r.newBest)) {
    seal = new Container();
    seal.position.set(big.width / 2 + SEAL_GAP, big.y - 6);
    c.addChild(seal);
  }
  // a won run's stars, and what the next one asks while the chapter lacks it; a newcomer's card
  // stops at the stars (no hint, time, badges or board: the essentials only)
  const down = stage ? 34 : 0; // the string of yards takes a line of its own
  let top = 350 + down;
  // the short first run won: what comes next, the whole chapter
  if (r.intro) {
    const next = fit(label(t('results.introNext', { n: BALANCE.waves }), 48, COLORS.dim), width);
    next.y = 384;
    c.addChild(next);
    return out(430);
  }
  if (r.stars > 0 && r.newcomer) {
    const row = starRow(r.stars, STAR);
    row.y = 390 + down;
    c.addChild(row);
    return out(450 + down, row);
  }
  if (r.newcomer) return out(top);
  let stars: Container | null = null;
  if (r.stars > 0) {
    stars = starRow(r.stars, STAR);
    stars.y = 390 + down;
    c.addChild(stars);
    top = 450 + down;
    const next = Math.max(r.stars, r.bestStars) + 1;
    if (next <= 3) {
      const hint = fit(label(next === 2 ? t('results.starNext2') : t('results.starNext3', { n: BALANCE.stars.lowest }), 48, COLORS.dim),
        width);
      hint.y = 484 + down;
      c.addChild(hint);
      top = 530 + down;
    }
  }
  // a won run's time, as the boards count it
  if (r.time) {
    const time = fit(label(t('results.time', { time: clockTenths(r.time.tenths) }), 56, COLORS.text), width);
    time.y = top + 34;
    c.addChild(time);
    top += 76;
  }
  // the best (or a new one), the time against the best time and the leaderboard place, side by side under the number
  const badges: Container[] = [];
  // a new best wears the ribbon, which unfurls once the stars are down
  const rib = r.newBest ? ribbon(t('results.newBest')) : null;
  if (rib) badges.push(rib);
  else if (!won && r.best > 0) badges.push(pill(t('results.best', { wave: reachedWave(r.best, BALANCE.waves) }), COLORS.dim));
  const v = r.time ? verdict(r.time.tenths, r.time.best) : null;
  if (v?.kind === 'faster') badges.push(pill(t('results.timeFaster', { s: v.s }), COLORS.gold, 48));
  else if (v) badges.push(pill(t('results.timeBest', { time: v.best }), COLORS.dim));
  if (rank && typeof rank === 'object') badges.push(rankPill(rank));
  if (badges.length > 0) {
    const row = new Container();
    let x = 0;
    for (const b of badges) {
      b.x = x + b.width / 2;
      x += b.width + 24;
      row.addChild(b);
    }
    row.pivot.x = (x - 24) / 2;
    if (row.width > width) row.scale.set(width / row.width);
    row.y = top + 52;
    c.addChild(row);
    top += 100;
  }
  if (typeof rank === 'string') {
    // why the run is on no board, under the badges
    const why = label(t(MISS[rank]), 48, COLORS.dim, { wordWrap: true, wordWrapWidth: width, breakWords: true, align: 'center' });
    why.anchor.set(0.5, 0);
    why.y = top + 10;
    c.addChild(why);
    top += why.height + 30;
  }
  return out(top, stars, rib);
}

/** What felled the hero (its picture beside it), the nearest goal across the strip with a bar for how near it came, and one short tip. */
export function fallPart(fall: DownInfo, waves: number, width: number, icons: IconSheet): Part {
  const c = new Container();
  const icon = fallIcon(fall.cause, fallFigures(icons, fall.monk));
  icon.scale.set(0.62);
  icon.position.set(-width / 2 + 95, 74);
  const textX = -width / 2 + 190;
  const cause = fit(label(t(`run.fall.${fall.cause}.cause`, { wave: waves + 1 }), 52, COLORS.saffron), width / 2 - textX - 30);
  cause.anchor.set(0, 0.5);
  cause.position.set(textX, 74);
  c.addChild(icon, cause);
  let y = 140;
  if (fall.goal) {
    // the goal has the strip's whole width, so it reads at full size
    const left = -width / 2 + 30;
    const goal = fit(label(goalText(fall.goal), 48, fall.goal.kind === 'record' ? COLORS.jade : COLORS.trim, {}, true), width - 60);
    goal.anchor.set(0, 0.5);
    goal.position.set(left, y + 26);
    const share = goalShare(waves, fall.goal);
    const barW = width - 60;
    const bar = new Graphics()
      .roundRect(left, y + 62, barW, 26, 13).fill(shade(COLORS.outline, 0.12))
      .roundRect(left, y + 62, Math.max(26, barW * share), 26, 13).fill(fall.goal.kind === 'record' ? COLORS.jade : COLORS.saffron)
      .roundRect(left, y + 62, barW, 26, 13).stroke({ color: COLORS.outline, width: 4 });
    c.addChild(goal, bar);
    y += 100;
  }
  const tip = label(t(`run.fall.${fall.cause}.tip`), 48, COLORS.dim, { wordWrap: true, wordWrapWidth: width - 60, breakWords: true,
    lineHeight: 58 });
  tip.anchor.set(0.5, 0);
  tip.y = y + 6;
  c.addChild(tip);
  y += tip.height + 36;
  c.addChildAt(new Graphics().roundRect(-width / 2, 0, width, y - 10, 28).fill({ color: COLORS.outline, alpha: 0.35 }), 0);
  return [c, y + 10];
}

/**
 * The gear found, one framed icon per item and tier with a count, the best first, each with its name ("Fine
 * Dog Tag ×2") and tier colour.
 */
function gearTiles(drops: readonly Drop[],
  icons: IconSheet): { tile: Container; name: string; color: number; tier: number; count: Text | null }[] {
  const seen = new Map<string, { d: Drop; n: number }>();
  for (const d of [...drops].sort((a, b) => b.tier - a.tier)) {
    const key = `${d.tier}|${d.item}`;
    const e = seen.get(key);
    if (e) e.n++;
    else seen.set(key, { d, n: 1 });
  }
  const names = dropLines(drops);
  return [...seen.values()].map(({ d, n }, i) => {
    const c = new Container();
    const color = TIER_COLORS[d.tier];
    c.addChild(new Graphics().roundRect(-62, -62, 124, 124, 22).fill(shade(color, -0.55)).stroke({ color, width: 7 }));
    c.addChild(iconSprite(icons, d.item, 100) ?? fit(label(dropName(d), 24, color), 110));
    let count: Text | null = null;
    if (n > 1) {
      // 57, not 48: a won card shrinks to 0.85 on a short phone, and the count must still read at 48
      const k = label(t('gear.count', { n }), 57, COLORS.text, { stroke: { color: COLORS.outline, width: 8 } });
      k.anchor.set(1, 1);
      k.position.set(72, 76);
      c.addChild(k);
      count = k;
    }
    return { tile: c, name: names[i][0], color, tier: d.tier, count };
  });
}

/**
 * The rewards part with what its ceremony moves: the copper chip, its coin and count, the gear tiles (tier,
 * "×N" count) and the name under them with its ring.
 */
export type Rewards = Part & {
  copper: Text;
  chip: Container;
  coin: Container;
  tiles: { tile: Container; tier: number; count: Text | null }[];
  gearName: Container | null;
  ring: Container | null;
};

/**
 * The copper paid, `total` (its number stepped up through `copper`), and the gear found, in rows,
 * under them the name of one piece: the best, or the one the pointer is over or last tapped (ringed).
 */
export function rewardsPart(r: Reward, total: number, icons: IconSheet, width: number): Rewards {
  const c = new Container();
  const coin = iconSprite(icons, 'copper', 96) ??
    new Graphics().circle(0, 0, 32).fill(COLORS.copper).stroke({ color: COLORS.outline, width: 5 });
  const copper = label(`+${total}`, 64, COLORS.copper, { stroke: { color: COLORS.outline, width: 8 } });
  copper.anchor.set(0, 0.5);
  const chip = new Container();
  coin.position.set(0, 0);
  copper.position.set(60, 0);
  chip.addChild(coin, copper);
  // centred on the full amount, so the count fills in to the right
  chip.position.set(-(12 + copper.width) / 2, 60);
  c.addChild(chip);
  let y = 130;
  // the incense altars' share of it, the wayside's (spent or won) and the curses' (each doubled with the
  // rest once the ad paid), so standing in an altar or taking a curse shows its pay
  const of = (n: number) => Math.round((n * total) / Math.max(1, r.copper));
  const wayside = of(r.wayside ?? 0);
  const lines = [
    r.altar > 0 && t('results.altar', { n: of(r.altar) }),
    wayside !== 0 && t('site.results.wayside', { n: wayside > 0 ? `+${wayside}` : `${wayside}` }),
    (r.curses ?? 0) > 0 && t('site.results.curses', { n: of(r.curses) }),
  ];
  for (const line of lines) {
    if (!line) continue;
    const share = label(line, 48, COLORS.copper);
    share.anchor.set(0.5, 0);
    share.y = y - 20;
    share.scale.set(Math.min(1, width / Math.max(1, share.width)));
    c.addChild(share);
    y += 50;
  }
  let gearName: Text | null = null;
  let gearRing: Graphics | null = null;
  const gear = gearTiles(shownDrops(r), icons);
  // as many rows as the width needs, the tiles shared out evenly between them (7 as 4 + 3, not 6 + 1)
  const fits = Math.max(1, Math.floor((width + 16) / 140));
  const per = Math.ceil(gear.length / Math.max(1, Math.ceil(gear.length / fits)));
  gear.forEach(({ tile }, i) => {
    const row = Math.floor(i / per);
    const inRow = Math.min(per, gear.length - row * per);
    tile.position.set(((i % per) - (inRow - 1) / 2) * 140, y + 70 + row * 140);
    c.addChild(tile);
  });
  if (gear.length > 0) {
    y += Math.ceil(gear.length / per) * 140 + 10;
    const name = label('', 64, COLORS.text, {}, true);
    name.anchor.set(0.5, 0);
    name.y = y + 4;
    const ring = new Graphics().roundRect(-72, -72, 144, 144, 28).stroke({ color: COLORS.text, width: 5 });
    ring.visible = gear.length > 1;
    const show = (i: number) => {
      name.text = gear[i].name;
      name.style.fill = gear[i].color;
      name.scale.set(Math.min(1, width / Math.max(1, name.width / name.scale.x)));
      ring.position.copyFrom(gear[i].tile.position);
    };
    gear.forEach(({ tile }, i) => {
      // a wordless pad over the tile takes the pointer, so the tile's count reads as no button
      const pad = new Container();
      pad.hitArea = new Rectangle(-62, -62, 124, 124);
      pad.eventMode = 'static';
      pad.cursor = 'pointer';
      pad.on('pointerover', () => show(i));
      pad.on('pointertap', () => show(i));
      tile.addChild(pad);
    });
    show(0);
    c.addChild(ring, name);
    gearName = name;
    gearRing = ring;
    y += 84;
  }
  return Object.assign([c, y] as Part, {
    copper,
    chip,
    coin,
    gearName,
    ring: gearRing,
    tiles: gear.map(({ tile, tier, count }) => ({ tile, tier, count })),
  });
}

/** The gear the rewards row shows: a newcomer's welcome gift (told in the news otherwise) joins the run's drops. */
function shownDrops(r: Reward): readonly Drop[] {
  return r.newcomer && r.gift ? [...r.drops, ...r.gift.drops] : r.drops;
}

/** The leaderboard place: a new best stays "checking" until the server has re-simulated it. */
export function rankPill(rank: RunRank): Container {
  if (rank.status === 'pending') return pill(t('results.rankPending', { rank: rank.rank }), COLORS.dim);
  return pill(t(rank.best ? 'results.rankNew' : 'results.rankShort', { rank: rank.rank }), rank.best ? COLORS.gold : COLORS.dim);
}
