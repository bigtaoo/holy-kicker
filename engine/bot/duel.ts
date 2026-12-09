import type { CardRules } from '../config';
import type { StatBonus } from '../content';
import { playChapter, type Fight, type RunStats } from './balance';
import type { BotStyle } from './bot';

// The boss duel (build/balance.mjs from=N): bots play a chapter up to the boss of wave N, with
// the build they have gathered on the way, and the fight is what counts: how long it lasted and
// the health the hero lost meanwhile. The night bosses' bar (docs/content.md "Night bosses"): a
// casual hero fells one in 30-70 s, no style takes over 3 minutes, a casual hero loses at least
// twice what a skilled one does (the attacks reward reading them).

/** A duel's pass marks, in seconds. */
const CASUAL_MIN = 30;
const CASUAL_MAX = 70;
const ANY_MAX = 180;

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const v = [...xs].sort((a, b) => a - b);
  return v[v.length >> 1];
}

/** Plays one seed of a duel: the chapter up to the boss of the wave, as `playChapter` reports it. */
export type DuelPlay = (seed: number, style: BotStyle) => Pick<RunStats, 'outcome' | 'wave' | 'fights'>;

/** Each style's `runs` seeds up to the boss of wave `wave`, as text lines (`play` stands in for the bot in tests). */
export function duelReport(
  runs: number,
  styles: readonly BotStyle[],
  chapter: number,
  wave: number,
  bonus: StatBonus = {},
  cards?: CardRules,
  play: DuelPlay = (seed, style) =>
    playChapter(seed, style, 50, 30, 'ball', [], chapter, bonus, false, 'kicker', false, null, undefined, [], cards, wave),
): string[] {
  const out: string[] = [];
  const hurtOf: Partial<Record<BotStyle, number>> = {};
  const slow: string[] = [];
  for (const style of styles) {
    out.push(`== ${style} duel: chapter ${chapter}, the boss of wave ${wave} ==`);
    const fights: Fight[] = [];
    let missed = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const r = play(seed, style);
      const f = r.fights.find((x) => x.wave === wave);
      if (!f) {
        missed++;
        out.push(`seed ${String(seed).padStart(2)}  never reached: ${r.outcome} on wave ${r.wave}`);
        continue;
      }
      fights.push(f);
      const how = f.seconds === null ? `${r.outcome} in the fight` : `felled in ${f.seconds}s`;
      out.push(`seed ${String(seed).padStart(2)}  ${f.kind.padEnd(9)} ${how.padEnd(22)} hurt ${f.hurt} (blows ${f.blows})`);
    }
    const felled = fights.filter((f) => f.seconds !== null);
    const secs = felled.map((f) => f.seconds!);
    const hurt = median(fights.map((f) => f.hurt));
    hurtOf[style] = hurt;
    const top = secs.length ? Math.max(...secs) : 0;
    if (top > ANY_MAX) slow.push(style);
    out.push(
      `-- boss fight seconds: median ${median(secs)}, max ${top}; boss fight damage: median ${hurt} (blows ${
        median(fights.map((f) => f.blows))
      }); ` +
        `felled ${felled.length}/${fights.length}${missed ? `, ${missed} never reached it` : ''}`,
    );
    if (style === 'casual') {
      const m = median(secs);
      out.push(`-- casual median ${m}s: ${m >= CASUAL_MIN && m <= CASUAL_MAX ? 'pass' : 'FAIL'} (${CASUAL_MIN}-${CASUAL_MAX}s)`);
    }
  }
  out.push(`-- no style over ${ANY_MAX}s: ${slow.length ? `FAIL (${slow.join(' ')})` : 'pass'}`);
  if (hurtOf.casual !== undefined && hurtOf.skilled !== undefined) {
    const ok = hurtOf.casual >= 2 * hurtOf.skilled;
    out.push(`-- casual hurt ${hurtOf.casual} vs skilled ${hurtOf.skilled}: ${ok ? 'pass' : 'FAIL'} (at least 2x)`);
  }
  return out;
}
