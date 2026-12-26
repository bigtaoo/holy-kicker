import { Graphics, type Container } from 'pixi.js';
import type { Ground, Mob } from '@hk/engine';
import type { LateArt } from './artTypes';
import { SHADOW_Z } from './shadow';
import { drawAltar, drawHazard, drawLateMark } from './hazardView';
import { PropView } from './propView';

// The late ground (docs/content.md "Map mechanics", "Late mobs"), drawn once the run has one
// (act 2 on): one floor Graphics under the horde for the altar's ring, every hazard's decal or
// glow and the late mobs' marks (hazardView.ts), and the props and ghost soldiers standing among
// the bodies (propView.ts). Their moments are effects (groundFx.ts, from simEvents.ts).

export class GroundView {
  /** On the ground with the shadows, so the horde stands on it. */
  private readonly floor = new Graphics();
  private readonly props: PropView;

  constructor(world: Container, art: LateArt | null = null) {
    this.floor.zIndex = SHADOW_Z + 0.6;
    world.addChild(this.floor);
    this.props = new PropView(world, art);
  }

  /** `g`: none in a stage's yard without the map's mark, which clears the last one's. */
  draw(g: Ground | undefined, mobs: readonly Mob[], alpha: number): void {
    const f = this.floor.clear();
    if (g?.altar) drawAltar(f, g.altar);
    this.props.draw(g, alpha, f);
    if (g) { for (const h of g.hazards) drawHazard(f, h, alpha); }
    for (const m of mobs) if (m.kind === 'fuse' || m.kind === 'mask') drawLateMark(f, m, alpha);
  }
}
