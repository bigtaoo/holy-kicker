import { CURSE_IDS, SITE_KINDS, VARIETY, WARE_IDS, type CurseId, type SiteKind, type Variety, type WareId } from '../config';
import type { Card } from '../content';
import type { SimEvent, WaysideResult } from '../events';
import { dist2 } from '../math/fixed';
import { BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import type { Player, SimState } from '../state';
import { deal, handDone } from './build';
import { curseHeal } from './curses';
import { kickFull } from '../kick';
import { bossUp, isBossWave, isEliteWave, isMidBoss, isShrineWave } from './waves';

// Run variety (docs/run-variety.md, engine 67): on VARIETY.siteWaves a wayside site stands near the
// hero, drawn from a bag of SITE_KINDS, and on VARIETY.steleWaves a curse stele. Standing in its
// ring opens it: a merchant's wares, the blood altar's trade or a stele's curses come as a fixed hand
// (siteCard takes the pick), the bell sets a trial (fell VARIETY.trial.kills in time, or take no
// blow) that pays copper. Never on an elite, boss or shrine wave; the bell's trial
// waits while a boss stands. Every draw is from s.ai; nothing here runs without s.variety.

function event(events: SimEvent[], kind: SiteKind, result: WaysideResult, x: number, y: number): void {
  events.push({ type: 'wayside', kind, result, x, y });
}

/** `n` different indexes below `of`, skipping those in the mask `skip`. */
function distinct(s: SimState, n: number, of: number, skip: number): number[] {
  const out: number[] = [];
  let mask = skip;
  for (let k = 0; k < n; k++) {
    let free = 0;
    for (let i = 0; i < of; i++) if (!(mask & (1 << i))) free++;
    if (free === 0) break;
    let pick = s.ai.int(free);
    for (let i = 0; i < of; i++) {
      if (mask & (1 << i) || pick-- !== 0) continue;
      mask |= 1 << i;
      out.push(i);
      break;
    }
  }
  return out;
}

/** The next kind from the bag (each of SITE_KINDS once before any comes again). */
function fromBag(s: SimState, v: Variety): SiteKind {
  if (v.bag === (1 << SITE_KINDS.length) - 1) v.bag = 0;
  const [i] = distinct(s, 1, SITE_KINDS.length, v.bag);
  v.bag |= 1 << i;
  return SITE_KINDS[i];
}

/** A spot VARIETY.site.near from `p`: ahead of him while he moves, anywhere around him otherwise. */
function spotNear(s: SimState, p: Player): { x: number; y: number } {
  const a = p.moveMag > 0 ? (p.moveBrad + s.ai.int(BRAD_FULL / 4) - BRAD_FULL / 8) & (BRAD_FULL - 1) : s.ai.int(BRAD_FULL);
  const r = VARIETY.site.near;
  return { x: p.x + Math.trunc((cosB(a) * r) / TRIG_ONE), y: p.y + Math.trunc((sinB(a) * r) / TRIG_ONE) };
}

function place(s: SimState, v: Variety, events: SimEvent[], kind: SiteKind): void {
  const p = s.players.find((q) => !q.dead) ?? s.players[0];
  const at = spotNear(s, p);
  let goods: number[] = [];
  if (kind === 'merchant') goods = distinct(s, VARIETY.merchant.wares, WARE_IDS.length, 0);
  if (kind === 'stele') {
    let held = 0;
    for (const c of v.curses) held |= 1 << CURSE_IDS.indexOf(c.id);
    goods = distinct(s, VARIETY.curse.offer, CURSE_IDS.length, held);
    if (goods.length === 0) return;
  }
  v.site = { kind, x: at.x, y: at.y, t: 0, life: VARIETY.site.life, goods };
  v.met++;
  event(events, kind, 'up', at.x, at.y);
}

/** True when wave `w` may bring a site: not past the run, nor an elite, boss or shrine wave. */
function quietWave(w: number, last: number): boolean {
  return w < last && !isEliteWave(w, last) && !isBossWave(w, last) && !isMidBoss(w, last) && !isShrineWave(w, last);
}

function waveStart(s: SimState, v: Variety, events: SimEvent[]): void {
  v.wave = s.wave;
  if (!quietWave(s.wave, s.config.waves)) return;
  let kind: SiteKind | null = null;
  if (VARIETY.siteWaves.includes(s.wave)) kind = fromBag(s, v);
  else if (VARIETY.steleWaves.includes(s.wave) && s.config.chapter >= VARIETY.steleFrom) kind = 'stele';
  if (!kind) return;
  if (v.site) event(events, v.site.kind, 'gone', v.site.x, v.site.y);
  v.site = null;
  place(s, v, events, kind);
}

/** The hand a site opens with: its goods and a card to walk on. */
function handOf(kind: SiteKind, goods: readonly number[]): Card[] {
  const walk: Card = { kind: 'wayside', id: 'walk' };
  if (kind === 'merchant') return [...goods.map((g): Card => ({ kind: 'wayside', id: WARE_IDS[g] })), walk];
  if (kind === 'blood') return [{ kind: 'wayside', id: 'blood' }, walk];
  return [...goods.map((g): Card => ({ kind: 'curse', id: CURSE_IDS[g] })), walk];
}

function healthOf(s: SimState): number {
  let hp = 0;
  for (const p of s.players) if (!p.dead) hp += p.hp;
  return hp;
}

function open(s: SimState, v: Variety, events: SimEvent[], p: Player): void {
  const site = v.site!;
  v.site = null;
  v.opened++;
  if (site.kind === 'bell') {
    const fell = s.ai.int(2) === 0;
    const t = VARIETY.trial;
    v.trial = { kind: fell ? 'fell' : 'unhit', left: fell ? t.fellTicks : t.unhitTicks, felled: 0, hp: healthOf(s) };
    event(events, 'bell', 'trial', site.x, site.y);
    return;
  }
  p.offer = handOf(site.kind, site.goods);
  event(events, site.kind, 'open', site.x, site.y);
}

function standing(s: SimState, v: Variety, events: SimEvent[]): void {
  const site = v.site!;
  const lead = s.players.find((q) => !q.dead);
  if (!lead) return;
  if (--site.life <= 0) {
    v.site = null;
    event(events, site.kind, 'gone', site.x, site.y);
    return;
  }
  const far = VARIETY.site.far;
  if (dist2(site.x - lead.x, site.y - lead.y) > far * far) {
    const at = spotNear(s, lead);
    site.x = at.x;
    site.y = at.y;
    site.t = 0;
  }
  // the bell waits while a boss stands: the trial would fight the boss's bar for the screen
  if (site.kind === 'bell' && bossUp(s)) return;
  const r2 = VARIETY.site.radius * VARIETY.site.radius;
  const by = s.players.find((q) => !q.dead && dist2(site.x - q.x, site.y - q.y) <= r2);
  site.t = by ? site.t + 1 : 0;
  if (by && site.t >= VARIETY.site.need) open(s, v, events, by);
}

function trialStep(s: SimState, v: Variety, events: SimEvent[]): void {
  const t = v.trial!;
  if (bossUp(s)) return;
  const lead = s.players.find((q) => !q.dead) ?? s.players[0];
  let won: boolean;
  let lost: boolean;
  t.left--;
  if (t.kind === 'fell') {
    for (const e of events) if (e.type === 'mobDown' || e.type === 'eliteDown') t.felled++;
    won = t.felled >= VARIETY.trial.kills;
    lost = !won && t.left <= 0;
  } else {
    const hp = healthOf(s);
    lost = hp < t.hp;
    t.hp = hp;
    won = !lost && t.left <= 0;
  }
  if (!won && !lost) return;
  v.trial = null;
  event(events, 'bell', won ? 'won' : 'lost', lead.x, lead.y);
  if (!won) return;
  v.copper += VARIETY.trial.prize;
}

/** Sites and trials, once the tick's kills are in (before the waves). */
export function varietySystem(s: SimState, events: SimEvent[]): void {
  const v = s.variety;
  if (!v || s.outcome !== 'playing') return;
  if (s.wave !== v.wave) waveStart(s, v, events);
  if (v.site) standing(s, v, events);
  if (v.trial) trialStep(s, v, events);
}

/** The site a fixed hand came from: a stele's has curses, the altar's its blood card, else the merchant's. */
function handKind(offer: readonly Card[]): SiteKind {
  if (offer.some((c) => c.kind === 'curse')) return 'stele';
  return offer.some((c) => c.id === 'blood') ? 'blood' : 'merchant';
}

/** Takes card `index` of a site's hand (players.ts, in place of pickCard). */
export function siteCard(s: SimState, events: SimEvent[], p: Player, index: number): void {
  const v = s.variety;
  const card = p.offer[index];
  if (!v || !card) return;
  const kind = handKind(p.offer);
  p.offer = [];
  let result: WaysideResult = 'walk';
  if (card.kind === 'curse') {
    v.curses.push({ id: card.id as CurseId, wave: s.wave });
    result = 'curse';
  } else if (card.id === 'blood') {
    p.hp = Math.max(1, p.hp - Math.max(1, Math.trunc((p.hp * VARIETY.bloodPercent) / 100)));
    p.offer = deal(s, p);
    result = 'blood';
  } else if (card.id !== 'walk') {
    ware(s, events, p, card.id as WareId);
    v.copper -= VARIETY.merchant.price[card.id as WareId];
    result = 'bought';
  }
  event(events, kind, result, p.x, p.y);
  handDone(s, events, p);
}

function ware(s: SimState, events: SimEvent[], p: Player, id: WareId): void {
  if (id === 'tea') p.hp = Math.min(p.maxHp, p.hp + curseHeal(s, Math.trunc((p.maxHp * VARIETY.merchant.teaPercent) / 100)));
  else if (id === 'reroll') p.rerolls--;
  else if (p.charge < kickFull(p)) {
    p.charge = kickFull(p);
    events.push({ type: 'kickReady', owner: p.owner });
  }
}
