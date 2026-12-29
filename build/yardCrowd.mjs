import { fights, median, pct, share, sum } from './yardStats.mjs';

// Two of the stage's lines that need more than a row: the fewest mobs a portrait screen should hold, and
// what each door's sign is worth (docs/yard-design.md "Doors").

/** The mobs a portrait screen should hold on average in a stage's fights. */
export const SCREEN_FLOOR = 18;

/** The signs weighed (engine/doors.ts SIGN_IDS), each by a casual bot who takes it wherever it shows. */
export const SIGN_NAMES = ['sutra', 'medicine', 'coin', 'elite', 'merchant', 'bell', 'blood', 'stele', 'mark'];
/** How far, in points, a sign may move the casual bot's wins. */
const SWAY = 12;

/** What wanting `sign` came to on the seeds where the bot met it, against the bot's own choice there. */
function sway(gs, sign) {
  const pairs = gs.flatMap((g) => {
    const [forced, free] = [g('stage', `casual+${sign}`), g('stage', 'casual')];
    return forced.rs.map((r, i) => [r, free.rs[i]]).filter(([r]) => r.signs.includes(sign));
  });
  const [forced, free] = [0, 1].map((i) => pairs.map((p) => p[i]));
  const wins = (rs) => (rs.length ? (rs.filter((r) => r.won).length * 100) / rs.length : NaN);
  return { runs: pairs.length, forced, free, won: wins(forced), usual: wins(free),
    taken: sum(forced.map((r) => r.signs.filter((x) => x === sign).length)) };
}

/** The line that no sign is worth taking always, or never. */
export const signLine = {
  name: `a sign taken wherever it shows moves casual's wins by no more than ${SWAY} points (all the chapters' runs that met it)`,
  needs: () => ['casual', ...SIGN_NAMES.map((sign) => `casual+${sign}`)].map((style) => ['stage', style]),
  all: (gs) => {
    const off = SIGN_NAMES.map((sign) => {
      const { won, usual } = sway(gs, sign);
      return { sign, by: Math.round(won - usual) };
    });
    return [off.every(({ by }) => Math.abs(by) <= SWAY), off.map(({ sign, by }) => `${sign} ${by > 0 ? '+' : ''}${by}`).join(', ')];
  },
  table: (gs, places) => {
    console.log('       sign     runs doors   won usual  diff | time won usual | hurt/m usual | kills/m usual | diff by stage');
    for (const sign of SIGN_NAMES) {
      const x = sway(gs, sign);
      const hurt = (rs) => (sum(rs.map((r) => r.hurt)) * 60) / sum(rs.map((r) => r.seconds));
      const time = (rs) => median(rs.filter((r) => r.won).map((r) => r.seconds));
      const each = gs.map((g, i) => {
        const own = sway([g], sign);
        return `${places[i].join('-')} ${Math.round(own.won - own.usual)}`;
      });
      const cell = (v, w) => (Number.isFinite(v) ? v.toFixed(0) : '-').padStart(w);
      console.log(
        `       ${sign.padEnd(8)}${cell(x.runs, 5)}${cell(x.taken, 6)}${cell(x.won, 6)}${cell(x.usual, 6)}${cell(x.won - x.usual, 6)} |${
          cell(time(x.forced), 9)
        }${cell(time(x.free), 6)} |${cell(hurt(x.forced), 7)}${cell(hurt(x.free), 6)} |${cell(fights(x.forced).kills, 8)}${
          cell(fights(x.free).kills, 6)
        } | ${each.join(', ')}`,
      );
    }
    const all = gs.map((g) => g('stage', 'casual'));
    console.log(
      `       (his own choice wins ${all.map((r, i) => `${places[i].join('-')} ${share(r)}`).join(', ')}; of the wins in all ${
        pct(sum(all.map((r) => r.won)), sum(all.map((r) => r.runs)))
      } %)`,
    );
  },
};
