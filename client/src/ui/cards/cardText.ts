import type { FormId, Card, CardKind, InscriptionId, PassiveId, Stat, Player, RelicId, SpellId, SutraId } from '@hk/engine';
import { DAMAGE, SHRINE } from '@hk/engine/config';
import { EVOLVE, MAX_LEVEL, PASSIVES, SPELL_CAST, SPELL_EVOLVED, SPELL_LEVELS, VOW_HASTE } from '@hk/engine/content';
import { BALL_FORMS, BEADS_FORMS, BOWL_FORMS, FISH_FORMS, STAFF_FORMS } from '@hk/engine/forms';
import { TICK_RATE } from '@hk/engine/math/fixed';
import { cardMonk, STOMP } from '@hk/engine/monkCards';
import { BEADS_AWAKENED, BEADS_LEVELS, BOWL_AWAKENED, BOWL_LEVELS, FISH, FISH_AWAKENED, FISH_LEVELS, RELIC_IDS, RELIC_LEVELS,
  STAFF_AWAKENED, STAFF_LEVELS } from '@hk/engine/relics';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { sutraGoal } from '../../meta/unlocks';
import { pairsOf, type IconId } from '../hud/buildSlots';
import { inscriptionLine } from '../gear/inscriptionText';
import { cardTags, type TagChip } from '../hud/synergyRows';
import { siteText, type WareIcon } from './siteText';

// What a level-up card says (docs/content.md "International players"): the name, "New!" or
// the level step, and one short line per change with numbers, read from the engine's tables
// so the card never disagrees with the game. Pure, so it is tested without Pixi.

export interface CardText {
  kind: CardKind;
  name: string;
  /** "New!", "Lv 2 → 3" or "Evolve!". */
  tag: string;
  fresh: boolean;
  lines: string[];
  /** A one-time teaching line under the effect lines, in a quieter ink (the evolution badge's, runWatch.ts). */
  note?: string;
  /** The item's icon, a shrine blessing's (SHRINE_ICON) or a ware's (WARE_ICON); null for a drawn shape. */
  icon: IconId | ShrineIcon | WareIcon | null;
  /** What the item evolves with (shown small on the icon), see pairsOf. */
  pairs: IconId[];
  /** A spell's or passive's tags with the build's count once it is taken (synergyRows.ts); missing on the rest. */
  tags?: TagChip[];
}

/** The stats a passive can raise (every stat but attack, which only gear and training give). */
type StepStat = Exclude<Stat, 'attack'>;

function seconds(ticks: number, places = 1): string {
  const k = 10 ** places;
  return String(Math.round((ticks / TICK_RATE) * k) / k);
}

/** A time's step "0.5s → 0.4s", one more decimal where one rounds both ends alike ("0.5s → 0.47s"). */
function secondsStep(a: number, b: number): { a: string; b: string } {
  const places = seconds(a) === seconds(b) ? 2 : 1;
  return { a: seconds(a, places), b: seconds(b, places) };
}

/** "+40" for 100 -> 140. */
function gain(a: number, b: number): number {
  return Math.round((b / a - 1) * 100);
}

/** The staff's and the wooden fish's steps: reach, damage, cooldown. */
function reachLines(rows: readonly { reach: number; damage: number; cooldown: number }[], level: number): string[] {
  const a = rows[level - 1];
  const b = rows[level];
  const lines: string[] = [];
  if (b.reach !== a.reach) lines.push(t('card.reach', { n: gain(a.reach, b.reach) }));
  if (b.damage !== a.damage) lines.push(t('card.damage', { n: gain(a.damage, b.damage) }));
  if (b.cooldown !== a.cooldown) lines.push(t('card.cooldown', secondsStep(a.cooldown, b.cooldown)));
  return lines;
}

/** The prayer beads' steps: beads, damage, spin (a shorter turn). */
function beadsLines(rows: readonly { count: number; damage: number; turn: number }[], level: number): string[] {
  const a = rows[level - 1];
  const b = rows[level];
  const lines: string[] = [];
  if (b.count !== a.count) lines.push(t('card.beads', { a: a.count, b: b.count }));
  if (b.damage !== a.damage) lines.push(t('card.damage', { n: gain(a.damage, b.damage) }));
  if (b.turn !== a.turn) lines.push(t('card.spin', { n: gain(b.turn, a.turn) }));
  return lines;
}

/** A relic's level steps, read from its form's table when it plays one (engine forms.ts). */
function relicLines(id: RelicId, level: number, form: FormId | undefined): string[] {
  const f = form ? form - 1 : -1;
  if (id === 'staff') return reachLines(f < 0 ? STAFF_LEVELS : STAFF_FORMS[f].levels, level);
  if (id === 'fish') return reachLines(f < 0 ? FISH_LEVELS : FISH_FORMS[f].levels, level);
  if (id === 'beads') return beadsLines(f < 0 ? BEADS_LEVELS : BEADS_FORMS[f].levels.map((r) => r[0]), level);
  if (id === 'bowl') {
    const rows = f < 0 ? BOWL_LEVELS : BOWL_FORMS[f].levels;
    const a = rows[level - 1].carry;
    const b = rows[level].carry;
    return (b !== a ? [t('card.carry', { a, b })] : []).concat(reachLines(rows, level));
  }
  const rows = f < 0 ? RELIC_LEVELS : BALL_FORMS[f].levels;
  const a = rows[level - 1];
  const b = rows[level];
  const lines: string[] = [];
  if (b.hits !== a.hits) lines.push(t('card.bounces', { a: a.hits, b: b.hits }));
  if (b.damage !== a.damage) lines.push(t('card.damage', { n: gain(a.damage, b.damage) }));
  if (b.cooldown !== a.cooldown) lines.push(t('card.cooldown', secondsStep(a.cooldown, b.cooldown)));
  return lines;
}

function spellDesc(id: SpellId): string {
  const l = SPELL_LEVELS[id][0];
  if (id === 'palm') return t('spell.palm.desc');
  if (id === 'bolt' || id === 'cymbal' || id === 'talisman' || id === 'bomb' || id === 'knives')
    return t(`spell.${id}.desc`, { n: l.count });
  if (id === 'bell') return t('spell.bell.desc', { s: seconds(l.cooldown) });
  if (id === 'lotus' || id === 'halo' || id === 'roar' || id === 'lions') return t(`spell.${id}.desc`);
  if (id === 'wooden' || id === 'lanterns') return t(`spell.${id}.desc`, { s: seconds(l.life) });
  return t('spell.incense.desc', { s: seconds(l.life) });
}

type CountedSpell = 'palm' | 'bolt' | 'cymbal' | 'halo' | 'talisman' | 'bomb' | 'knives' | 'lions' | 'wooden' | 'lanterns';

function spellLines(id: SpellId, level: number): string[] {
  const a = SPELL_LEVELS[id][level - 1];
  const b = SPELL_LEVELS[id][level];
  const lines: string[] = [];
  // the bell, the incense, the lotus and the roar have no count
  if (b.count !== a.count)
    lines.push(t(`spell.${id as CountedSpell}.count`, { a: a.count, b: b.count }));
  if (b.radius !== a.radius) lines.push(t('card.area', { n: gain(a.radius, b.radius) }));
  // the halo's life is its time for a turn: shorter spins faster
  if (b.life !== a.life && id === 'halo') lines.push(t('card.spin', { n: gain(b.life, a.life) }));
  else if (b.life !== a.life) lines.push(t('card.duration', secondsStep(a.life, b.life)));
  if (b.damage !== a.damage) lines.push(t('card.damage', { n: gain(a.damage, b.damage) }));
  if (b.cooldown !== a.cooldown) lines.push(t('card.cooldown', secondsStep(a.cooldown, b.cooldown)));
  return lines;
}

/** A passive's line on a new card, its numbers filled in (also the monk panel's own-card line). */
export function passiveDesc(id: PassiveId): string {
  const def = PASSIVES[id];
  if (id === 'karma' || id === 'focus' || id === 'wind') return t(`passive.${id}.desc`, { n: def.perLevel, m: def.also!.perLevel });
  if (id === 'vow') return t('passive.vow.desc', { n: def.perLevel, m: VOW_HASTE });
  if (id === 'inch') return t('passive.inch.desc', { x: critTimes(def.perLevel) });
  if (id === 'stomp') return t('passive.stomp.desc', { n: def.perLevel, s: seconds(STOMP.every) });
  // regen is per mille of max health per second
  return t(`passive.${id}.desc`, { n: id === 'rice' ? def.perLevel / 10 : def.perLevel });
}

/** A crit's multiplier with One-Inch Strike's `extra` percent of a hit: "3.25". */
function critTimes(extra: number): number {
  return (DAMAGE.critMul * 100 + extra) / 100;
}

/** A passive's stat at `level`, as the card shows it: "−16%", "+30%", "1.2%" for regen, "×3.5" for a crit, "120%" for the stomp. */
function statValue(stat: Stat, perLevel: number, level: number): string {
  const n = perLevel * level;
  if (stat === 'regen') return `${n / 10}%`;
  if (stat === 'critHit') return `×${critTimes(n)}`;
  if (stat === 'stomp') return `${n}%`;
  return `${stat === 'cooldown' ? '−' : '+'}${n}%`;
}

/** A passive's step: what it gives now and what it will give, per stat (Karma and Focus raise two). */
function passiveLines(id: PassiveId, level: number): string[] {
  const def = PASSIVES[id];
  return [def, ...(def.also ? [def.also] : [])].map(({ stat, perLevel }) =>
    t(`card.step.${stat as StepStat}`, { a: statValue(stat, perLevel, level), b: statValue(stat, perLevel, level + 1) })
  );
}

/**
 * The one-time line that explains the small badge of what an item evolves with: the first
 * card a player sees with one (RunWatch keeps the once).
 */
export function pairsLine(text: CardText): string {
  const id = text.pairs[0];
  const name = isRelic(id)
    ? t(`relic.${id}.name`)
    : id in SPELL_LEVELS
    ? t(`spell.${id as SpellId}.name`)
    : t(`passive.${id as PassiveId}.name`);
  return t('card.pairs', { name });
}

function isRelic(id: string): id is RelicId {
  return RELIC_IDS.includes(id as RelicId);
}

/** What an evolution or awakening adds, in one line (also the Codex detail); `form` is the relic's (engine forms.ts). */
export function evolveDesc(id: SpellId | RelicId, form?: FormId): string {
  if (id === 'ball') return t('evolve.ball.desc', { n: EVOLVE.splinters + 1 });
  if (id === 'staff') return t('evolve.staff.desc');
  if (id === 'fish') return t('evolve.fish.desc', { n: FISH.stunEvery, s: seconds(FISH.stun) });
  if (id === 'beads') return t('evolve.beads.desc');
  if (id === 'bowl') return t('evolve.bowl.desc', { n: (form ? BOWL_FORMS[form - 1].awakened : BOWL_AWAKENED).carry });
  if (id === 'palm') return t('evolve.palm.desc', { s: seconds(SPELL_EVOLVED.palm.life) });
  if (id === 'incense') {
    // per mille of max health per field tick, as percent per second
    return t('evolve.incense.desc', { n: Math.round((EVOLVE.incenseHeal * TICK_RATE) / SPELL_CAST.fieldTick) / 10 });
  }
  if (id === 'bell') return t('evolve.bell.desc', { s: seconds(EVOLVE.bellGuard) });
  if (id === 'cymbal') return t('evolve.cymbal.desc', { n: SPELL_EVOLVED.cymbal.count });
  if (id === 'halo') return t('evolve.halo.desc', { n: SPELL_EVOLVED.halo.count });
  if (id === 'lotus' || id === 'roar') return t(`evolve.${id}.desc`);
  if (id === 'lions' || id === 'wooden' || id === 'lanterns') return t(`evolve.${id}.desc`, { n: SPELL_EVOLVED[id].count });
  if (id === 'bomb') return t('evolve.bomb.desc', { n: EVOLVE.bombVolley });
  if (id === 'talisman' || id === 'knives') return t(`evolve.${id}.desc`);
  return t('evolve.bolt.desc');
}

/** A sutra's name: the spell or the passive it adds. */
export function sutraName(id: SutraId): string {
  return id === 'focus' ? t('passive.focus.name') : t(`spell.${id}.name`);
}

/** What earns a sutra, e.g. "Reach wave 25 in a chapter". */
export function sutraGoalText(id: SutraId): string {
  const g = sutraGoal(id);
  return t(`sutra.${g.kind}`, { n: g.n });
}

/** An evolution card: what changes, then the area or damage gained over level 5. */
function evolveText(id: SpellId | RelicId, form: FormId | undefined): CardText {
  const lines = [evolveDesc(id, form)];
  if (id === 'staff') lines.push(t('card.reach', { n: gain(STAFF_LEVELS[MAX_LEVEL - 1].reach, STAFF_AWAKENED.reach) }));
  else if (id === 'fish') lines.push(t('card.reach', { n: gain(FISH_LEVELS[MAX_LEVEL - 1].reach, FISH_AWAKENED.reach) }));
  else if (id === 'beads') {
    const rows = form ? BEADS_FORMS[form - 1] : { levels: BEADS_LEVELS.map((r) => [r]), awakened: BEADS_AWAKENED };
    const total = rows.awakened.reduce((n, r) => n + r.count, 0);
    lines.push(t('card.beads', { a: rows.levels[MAX_LEVEL - 1][0].count, b: total }));
  } else if (id === 'bowl') lines.push(t('card.reach', { n: gain(BOWL_LEVELS[MAX_LEVEL - 1].reach, BOWL_AWAKENED.reach) }));
  else if (!isRelic(id) && id !== 'cymbal') {
    const a = SPELL_LEVELS[id][MAX_LEVEL - 1];
    const b = SPELL_EVOLVED[id];
    if (b.radius !== a.radius) lines.push(t('card.area', { n: gain(a.radius, b.radius) }));
    if (b.damage !== a.damage) lines.push(t('card.damage', { n: gain(a.damage, b.damage) }));
  }
  const tag = isRelic(id) ? t('card.awaken') : t('card.evolve');
  return { kind: 'evolve', name: t(`evolve.${id}.name`), tag, fresh: true, lines, icon: id, pairs: [] };
}

/**
 * The text of `card` for player `p` (whose build says whether it is new or a level step); a new spell or
 * passive the run carries an inscription for (`ins`, RunConfig.inscriptions) says so in its note. A wayside
 * site's or a curse stele's card prices in `perWave`, a wave's copper in the run, and the altar's gives `trade` picks (siteText.ts).
 */
export function cardText(card: Card, p: Player, ins: readonly InscriptionId[] = [], perWave = 0, trade = 1): CardText {
  if (card.kind === 'shrine') return shrineText(card.id);
  if (card.kind === 'wayside' || card.kind === 'curse') return siteText(card, perWave, trade, p.hp >= p.maxHp);
  // a relic's awakening reads its form; a spell's evolution has none
  if (card.kind === 'evolve') return evolveText(card.id as SpellId | RelicId, isRelic(card.id) ? p.form : undefined);
  const levelTag = (level: number) => t('card.level', { a: level, b: level + 1 });
  const item = { icon: card.id as IconId, pairs: pairsOf(p, card.id as IconId) };
  const inscribed = (id: string) =>
    ins.includes(id as InscriptionId) ? { note: t('inscribe.card', { line: inscriptionLine(id as InscriptionId) }) } : {};
  if (card.kind === 'relic') {
    const id = card.id as RelicId;
    return { kind: 'relic', name: t(`relic.${id}.name`), tag: levelTag(p.relic), fresh: false, lines: relicLines(id, p.relic, p.form),
      ...item };
  }
  if (card.kind === 'spell') {
    const id = card.id as SpellId;
    const slot = p.spells.find((s) => s.id === id);
    const name = t(`spell.${id}.name`);
    const tags = cardTags(id, p);
    if (!slot) return { kind: 'spell', name, tag: t('card.new'), fresh: true, lines: [spellDesc(id)], ...item, tags, ...inscribed(id) };
    return { kind: 'spell', name, tag: levelTag(slot.level), fresh: false, lines: spellLines(id, slot.level), ...item, tags };
  }
  const id = card.id as PassiveId;
  const slot = p.passives.find((s) => s.id === id);
  return {
    kind: 'passive',
    name: t(`passive.${id}.name`),
    tag: slot ? levelTag(slot.level) : t('card.new'),
    fresh: !slot,
    // a new passive says in words what it is for before its number, which alone means little to a new player;
    // a monk's own card says whose it is instead, its number already saying what it does
    lines: slot ? passiveLines(id, slot.level) : cardMonk(id) ? [passiveDesc(id)] : [t(`passive.${id}.blurb`), passiveDesc(id)],
    ...item,
    tags: cardTags(id, p),
    ...(slot ? {} : { ...onlyNote(id), ...inscribed(id) }),
  };
}

/** A monk's own card says, when new, whose it is (docs/monk-personality.md). */
function onlyNote(id: PassiveId): { note?: string } {
  const monk = cardMonk(id);
  return monk ? { note: t('monk.cardOnly', { monk: t(`monk.${monk}.name`) }) } : {};
}

/** The icon sheet's frames the shrine blessings wear: health, a level's worth of experience, the run's coins. */
export const SHRINE_ICON = { heal: 'train_hp', insight: 'train_xp', offering: 'copper' } as const;
type ShrineIcon = (typeof SHRINE_ICON)[keyof typeof SHRINE_ICON];

function shrineText(id: string): CardText {
  const name = t(`shrine.${id as 'heal' | 'insight' | 'offering'}.name`);
  const lines = id === 'heal' ?
    [t('shrine.heal.desc', { n: SHRINE.healPercent })]
    : id === 'insight' ?
    [t('shrine.insight.desc')]
    : [t('shrine.offering.desc'), t('shrine.offering.more', { n: BALANCE.offeringPercent })];
  const icon = id === 'heal' || id === 'insight' || id === 'offering' ? SHRINE_ICON[id] : null;
  return { kind: 'shrine', name, tag: '', fresh: false, lines, icon, pairs: [] };
}
