import { Text } from 'pixi.js';
import type { SimState } from '@hk/engine';

/**
 * The fps and tick readout over a run, for development builds only (Game hides it otherwise):
 * below the HUD strip, the wave counter and the boss bar, refreshed twice a second.
 */
export class DevReadout {
  readonly view = new Text({ text: '', style: { fill: 0xffffff, fontFamily: 'Arial', stroke: { color: 0x000000, width: 4 } } });
  /** The quality level's name, shown after the fps. */
  level = '';
  private timer = 0;

  layout(scale: number): void {
    this.view.style.fontSize = Math.max(10, 48 * scale);
    this.view.style.stroke = { color: 0x000000, width: Math.max(1, 4 * scale) };
    this.view.position.set(24 * scale, 460 * scale);
  }

  update(dt: number, fps: number, s: SimState): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.5;
    const p = s.players[0];
    this.view.text = `${Math.round(fps)} fps  ${this.level}
Lv ${p.level}  xp ${p.xp}  gems ${s.gems.length}  tick ${s.tick}`;
  }
}
