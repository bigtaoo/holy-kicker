import { Container, Graphics, type Text } from 'pixi.js';
import { iconSprite, type IconSheet } from './buildBar';
import { TIER_COLORS } from './gearText';
import {
  burstAt, CEREMONY, coinAt, coinPulseAt, copperAt, flipAt, GLOW_TIER, glowAt, ribbonAt, stampAt,
  type CeremonyPlan,
} from './resultsCeremony';
import { Burst, glow, rays } from './rewardFx';
import { COLORS, shade } from './widgets';

// Draws the results ceremony (resultsCeremony.ts) on the parts the screen already built: the
// stars stamp in over their hollows with rays and dust, the record ribbon unfurls, coins arc into
// the copper icon as the total steps up, the gear tiles turn over from a plain back and the fine
// ones keep a glow. `set(age)` shows the moment `age` seconds after the screen opened.

/** What the ceremony moves, handed over by the header and rewards parts. */
export interface CeremonyHooks {
  /** The header's star row (starRow) and one star's width; null without stars. */
  stars: Container | null;
  starSize: number;
  ribbon: Container | null;
  /** The rewards part, its copper chip and coin icon, the count, and the gear tiles with their tiers. */
  part: Container;
  chip: Container;
  coin: Container;
  copper: Text;
  tiles: readonly { tile: Container; tier: number }[];
  total: number;
}

interface Flip {
  tile: Container;
  back: Graphics;
  glow: Container | null;
  start: number;
}

export class ResultsCeremonyView {
  private readonly stamps: { star: Container; rays: Burst; dust: Burst; land: number }[] = [];
  private readonly coins: { c: Container; base: number }[] = [];
  private readonly flips: Flip[] = [];
  private readonly coinScale: number;

  constructor(private readonly plan: CeremonyPlan, private readonly h: CeremonyHooks, icons: IconSheet) {
    this.coinScale = h.coin.scale.x;
    if (h.stars) this.starsFx(h.stars, h.starSize);
    const flock = new Container();
    flock.eventMode = 'none';
    for (let i = 0; i < plan.coins.length; i++) {
      const c = iconSprite(icons, 'copper', 60) ?? new Graphics().circle(0, 0, 22).fill(COLORS.copper).stroke({ color: COLORS.outline, width: 4 });
      flock.addChild(c);
      this.coins.push({ c, base: c.scale.x });
    }
    h.part.addChild(flock);
    h.tiles.forEach(({ tile, tier }, i) => {
      const color = TIER_COLORS[tier];
      // the plain back the tile shows until it turns over
      const back = new Graphics()
        .roundRect(-62, -62, 124, 124, 22).fill(shade(COLORS.panel, 0.08)).stroke({ color: COLORS.outline, width: 7 })
        .poly([0, -30, 30, 0, 0, 30, -30, 0]).fill(shade(COLORS.panel, 0.22)).stroke({ color: COLORS.outline, width: 4 });
      tile.addChild(back);
      let halo: Container | null = null;
      if (tier >= GLOW_TIER) {
        halo = new Container();
        // the finest pieces also get rays behind the halo
        if (tier >= GLOW_TIER + 2) halo.addChild(rays(14, 150, color, 0.35));
        halo.addChild(glow(124, 124, color, { steps: 3, spread: 12, alpha: 0.8 }));
        halo.position.copyFrom(tile.position);
        halo.eventMode = 'none';
        h.part.addChildAt(halo, h.part.getChildIndex(tile));
      }
      this.flips.push({ tile, back, glow: halo, start: plan.flips[i] ?? 0 });
    });
  }

  private starsFx(row: Container, size: number): void {
    const r = size / 2;
    this.plan.stars.forEach((land, i) => {
      const star = row.children[i] as Container | undefined;
      if (!star) return;
      // the hollow the star lands in, as the unlit ones look
      const hollow = new Graphics()
        .star(0, 0, 5, r, r * 0.48, 0).fill({ color: 0x000000, alpha: 0.2 })
        .stroke({ color: COLORS.outline, width: Math.max(4, size / 12), join: 'round' });
      hollow.position.copyFrom(star.position);
      const ray = new Burst({ rays: { n: 12, r: size * 1.35, color: COLORS.gold, peak: 0.55 } });
      ray.view.position.copyFrom(star.position);
      const dust = new Burst({ dust: { n: 6, spread: size * 0.9 } });
      dust.view.position.set(star.x, star.y + r * 0.7);
      row.addChildAt(hollow, 0);
      row.addChildAt(ray.view, 0);
      row.addChild(dust.view);
      this.stamps.push({ star, rays: ray, dust, land });
    });
  }

  set(age: number): void {
    for (const s of this.stamps) {
      const st = stampAt(age, s.land);
      s.star.scale.set(st.scale);
      s.star.alpha = st.alpha;
      s.rays.set(burstAt(age, s.land));
      s.dust.set(burstAt(age, s.land, CEREMONY.burst * 0.9));
    }
    if (this.h.ribbon) {
      const k = ribbonAt(age, this.plan.ribbon);
      this.h.ribbon.scale.set(Math.max(0.01, k), 0.7 + 0.3 * Math.min(1, k));
      this.h.ribbon.alpha = Math.min(1, k * 3);
    }
    this.coinsAt(age);
    for (const f of this.flips) {
      const fl = flipAt(age, f.start);
      f.tile.scale.x = fl.sx;
      f.back.visible = !fl.face;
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
    if (!h.copper.destroyed) h.copper.text = `+${copperAt(age, this.plan, h.total)}`;
  }
}
