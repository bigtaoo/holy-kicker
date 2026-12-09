import { Container, Graphics, type Text } from 'pixi.js';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { TIER_COLORS } from '../gear/gearText';
import { burstAt, CEREMONY, coinAt, coinPulseAt, copperAt, copperShownAt, flipAt, gearNameAt, glowAt, ribbonAt, stampAt,
  type CeremonyPlan } from './resultsCeremony';
import { Burst, tileBack, tileHalo } from '../motion/rewardFx';
import { COLORS } from '../widgets/colors';
import { sealStamp, type Seal } from '../widgets/sealStamp';

// Draws the results ceremony (resultsCeremony.ts) on the parts the screen already built: the
// stars stamp in over their hollows with rays and a spray of gold sparks, the red seal comes down
// beside the wave on a clear or a new best, the record ribbon unfurls, coins arc into
// the copper icon as the total steps up, the gear tiles turn over from a plain back and the fine
// ones keep a glow. `set(age)` shows the moment `age` seconds after the screen opened.

/** What the ceremony moves, handed over by the header and rewards parts. */
export interface CeremonyHooks {
  /** The header's star row (starRow) and one star's width; null without stars. */
  stars: Container | null;
  starSize: number;
  ribbon: Container | null;
  /** Where the header's seal goes (a clear or a new best, the monk's results); null for none. */
  seal: Container | null;
  /**
   * The rewards part, its copper chip and coin icon, the count, the gear tiles with their tiers and "×N"
   * counts, and the name under them.
   */
  part: Container;
  chip: Container;
  coin: Container;
  copper: Text;
  tiles: readonly { tile: Container; tier: number; count: Container | null }[];
  gearName: Container | null;
  ring: Container | null;
  total: number;
}

interface Flip {
  tile: Container;
  back: Graphics;
  count: Container | null;
  glow: Container | null;
  start: number;
}

/** The header's seal: its size and its turn, a hand's quick stamp. */
const SEAL_SIZE = 104;
const SEAL_TURN = -0.14;

export class ResultsCeremonyView {
  private readonly stamps: { star: Container; rays: Burst; sparks: Burst; land: number }[] = [];
  private readonly coins: { c: Container; base: number }[] = [];
  private readonly flips: Flip[] = [];
  private readonly coinScale: number;
  private readonly seal: Seal | null;

  constructor(private readonly plan: CeremonyPlan, private readonly h: CeremonyHooks, icons: IconSheet) {
    this.coinScale = h.coin.scale.x;
    if (h.stars) this.starsFx(h.stars, h.starSize);
    this.seal = h.seal && plan.seal !== null ? sealStamp(h.seal, 0, 0, SEAL_SIZE, SEAL_TURN) : null;
    const flock = new Container();
    flock.eventMode = 'none';
    for (let i = 0; i < plan.coins.length; i++) {
      const c = iconSprite(icons, 'copper', 60) ??
        new Graphics().circle(0, 0, 22).fill(COLORS.copper).stroke({ color: COLORS.outline, width: 4 });
      flock.addChild(c);
      this.coins.push({ c, base: c.scale.x });
    }
    h.part.addChild(flock);
    h.tiles.forEach(({ tile, tier, count }, i) => {
      const back = tile.addChild(tileBack(124));
      const halo = tileHalo(124, tier, TIER_COLORS[tier]);
      if (halo) {
        halo.position.copyFrom(tile.position);
        h.part.addChildAt(halo, h.part.getChildIndex(tile));
      }
      this.flips.push({ tile, back, count, glow: halo, start: plan.flips[i] ?? 0 });
    });
  }

  private starsFx(row: Container, size: number): void {
    const r = size / 2;
    // taken before the hollows and rays go in at the bottom of the row, which shifts the indices
    const stars = [...row.children];
    this.plan.stars.forEach((land, i) => {
      const star = stars[i] as Container | undefined;
      if (!star) return;
      // the hollow the star lands in, as the unlit ones look
      const hollow = new Graphics()
        .star(0, 0, 5, r, r * 0.48, 0).fill({ color: 0x000000, alpha: 0.2 })
        .stroke({ color: COLORS.outline, width: Math.max(4, size / 12), join: 'round' });
      hollow.position.copyFrom(star.position);
      const ray = new Burst({ rays: { n: 12, r: size * 1.35, color: COLORS.gold, peak: 0.55 } });
      ray.view.position.copyFrom(star.position);
      // gold sparks flung from the landing (grey puffs read as smudges on the dark panel)
      const sparks = new Burst({
        sparks: { n: 7, reach: size * 0.95, colors: [COLORS.gold, 0xffffff, COLORS.saffron], size: Math.max(12, size * 0.16) },
      });
      sparks.view.position.copyFrom(star.position);
      row.addChildAt(hollow, 0);
      row.addChildAt(ray.view, 0);
      row.addChild(sparks.view);
      this.stamps.push({ star, rays: ray, sparks, land });
    });
  }

  set(age: number): void {
    for (const s of this.stamps) {
      const st = stampAt(age, s.land);
      s.star.scale.set(st.scale);
      s.star.alpha = st.alpha;
      s.rays.set(burstAt(age, s.land));
      s.sparks.set(burstAt(age, s.land, CEREMONY.burst));
    }
    if (this.seal && this.plan.seal !== null) this.seal.pose(Math.max(0, age - this.plan.seal));
    if (this.h.ribbon) {
      const k = ribbonAt(age, this.plan.ribbon);
      this.h.ribbon.scale.set(Math.max(0.01, k), 0.7 + 0.3 * Math.min(1, k));
      this.h.ribbon.alpha = Math.min(1, k * 3);
    }
    this.coinsAt(age);
    const named = gearNameAt(age, this.plan);
    if (this.h.gearName) this.h.gearName.alpha = named;
    if (this.h.ring) this.h.ring.alpha = named;
    for (const f of this.flips) {
      const fl = flipAt(age, f.start);
      f.tile.scale.x = fl.sx;
      f.back.visible = !fl.face;
      // the count sits over the tile's corner, so it would peek out from under the back
      if (f.count) f.count.visible = fl.face;
      if (f.glow) {
        const g = glowAt(age, f.start);
        f.glow.alpha = g;
        f.glow.visible = g > 0;
        f.glow.scale.set(0.85 + 0.25 * g);
      }
    }
  }

  private coinsAt(age: number): void {
    const h = this.h;
    // where the coins land: the copper icon, in the rewards part
    const tx = h.chip.x + h.coin.x;
    const ty = h.chip.y + h.coin.y;
    const n = this.coins.length;
    this.coins.forEach(({ c, base }, i) => {
      const p = coinAt(age, this.plan.coins[i]);
      c.visible = p !== null;
      if (p === null) return;
      // from a fan under the count, arcing over into the icon
      const sx = tx + 80 + (i - (n - 1) / 2) * 120;
      const sy = ty + 150 + (i % 2) * 40;
      const cx = (sx + tx) / 2 + 60;
      const cy = ty - 150;
      const u = 1 - p;
      c.position.set(u * u * sx + 2 * u * p * cx + p * p * tx, u * u * sy + 2 * u * p * cy + p * p * ty);
      c.scale.set(base * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, p * 1.2))));
      c.alpha = Math.min(1, p * 5);
    });
    h.coin.scale.set(this.coinScale * coinPulseAt(age, this.plan));
    if (h.copper.destroyed) return;
    h.copper.text = `+${copperAt(age, this.plan, h.total)}`;
    h.copper.visible = copperShownAt(age, this.plan);
  }
}
