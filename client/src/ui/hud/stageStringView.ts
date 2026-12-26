import { Container, Graphics } from 'pixi.js';
import { popIn } from '../motion/nodeTween';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { stageString, type Station } from './stageString';

// A stage's string of beads (stageString.ts) under the HUD's yard line, drawn like the experience bar's
// (docs/art-direction.md section 6): dark lacquer beads on a red cord, gold once earned.

const RIM = 4;

export class StageStringView {
  readonly view = new Container();
  private n = 0;
  private lit = -1;

  constructor() {
    this.view.eventMode = 'none';
  }

  /** The hero is in yard `n` of `total`, `done` percent through it (null: the hall); redrawn only as a bead changes. */
  set(n: number, total: number, done: number | null): void {
    const s = stageString(n, total, done);
    if (n === this.n && s.lit === this.lit) return;
    const moved = this.n > 0 && n > this.n;
    this.n = n;
    this.lit = s.lit;
    this.view.removeChildren().forEach((c) => c.destroy({ children: true }));
    const g = new Graphics();
    for (const [color, width] of [[COLORS.outline, 11], [TEMPLE.vermilion, 5]]) {
      g.moveTo(0, 0).lineTo(s.w - 8, 0).stroke({ color, width, cap: 'round' });
    }
    for (const b of s.beads) g.circle(b.x, 0, b.r + 3);
    if (s.beads.length > 0) g.fill(COLORS.outline);
    s.beads.forEach((b, i) => {
      g.circle(b.x, 0, b.r).fill(i < s.lit ? COLORS.gold : TEMPLE.lacquerDeep);
      if (i < s.lit) g.circle(b.x - b.r * 0.36, -b.r * 0.36, b.r * 0.26).fill({ color: 0xffffff, alpha: 0.5 });
    });
    this.view.addChild(g);
    let last: Container | null = null;
    for (const st of s.stations) {
      const c = station(st);
      this.view.addChild(c);
      // the yard just cleared, or the hall just entered, pops
      if (st.state !== 'ahead') last = c;
    }
    if (moved && last) popIn(last, { from: 1.7, dur: 0.35 });
  }
}

function station(st: Station): Container {
  const c = new Container();
  c.x = st.x;
  const on = st.state !== 'ahead';
  const g = new Graphics().circle(0, 0, st.r + RIM).fill(COLORS.outline).circle(0, 0, st.r).fill(on ? COLORS.gold : TEMPLE.lacquerDeep);
  if (st.hall) g.circle(0, 0, st.r - 2).stroke({ color: on ? COLORS.saffron : TEMPLE.vermilion, width: 4 });
  if (st.hall) hallMark(g, st.r, on ? COLORS.outline : COLORS.gold);
  else if (st.state === 'done') {
    const k = st.r;
    g.moveTo(-k * 0.45, 0).lineTo(-k * 0.1, k * 0.38).lineTo(k * 0.5, -k * 0.4)
      .stroke({ color: COLORS.outline, width: 6, cap: 'round', join: 'round' });
  }
  c.addChild(g);
  return c;
}

/** The hall: a temple roof with turned-up eaves on two posts. */
function hallMark(g: Graphics, r: number, color: number): void {
  const k = r / 26;
  g.poly([-17, -1, -13, -4, -7, -13, 7, -13, 13, -4, 17, -1, 14, 2, -14, 2].map((v) => v * k)).fill(color);
  for (const x of [-10, 5]) g.rect(x * k, 2 * k, 5 * k, 11 * k).fill(color);
}
