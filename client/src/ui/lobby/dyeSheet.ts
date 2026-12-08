import type { MonkId } from '@hk/engine';
import type { TaoAsset } from '../../game/tao/TaoActor';
import { BALANCE } from '../../meta/balance';
import type { DyeLook } from './lobbyActions';
import type { LobbyFigure } from './lobbyStage';

// The dye shop's state between the lobby's redraws (ui/panels/dyePanel.ts): whose robe, which
// dye he is trying on, and the preview rig that is drawn with (dyed from his loaded atlas,
// game/dyedRig.ts). A rig is made once per pick and freed when the pick changes or the shop
// closes; a pick changed while its rig was being made lets the stale one go.

export class DyeSheet {
  monk: MonkId = 'kicker';
  /** The dye tried on: 0 for his own colours, else a dye list index + 1 (as save.dyes.worn). */
  pick = 0;
  /** The preview's figure, moved by the lobby's update. */
  figure: LobbyFigure | null = null;
  private made: { monk: MonkId; pick: number; rig: TaoAsset } | null = null;
  private asking = '';

  constructor(private readonly look: DyeLook | null, private readonly redraw: () => void) {}

  open(monk: MonkId, pick: number): void {
    this.monk = monk;
    this.pick = pick;
  }

  /** The rig of the pick; while it is being made, the last one of the same monk (or null), and a redraw once it is. */
  rig(): TaoAsset | null {
    const { monk, pick, made, look } = this;
    if (made && made.monk === monk && made.pick === pick) return made.rig;
    const key = `${monk}:${pick}`;
    if (look && this.asking !== key) {
      this.asking = key;
      look.rig(monk, pick ? BALANCE.dyes.list[pick - 1].id : null).then((rig) => {
        if (this.asking !== key) return look.free(monk, rig);
        this.asking = '';
        this.drop();
        this.made = { monk, pick, rig };
        this.redraw();
      }, () => {
        if (this.asking === key) this.asking = '';
      });
    }
    return made?.monk === monk ? made.rig : null;
  }

  update(dt: number): void {
    if (this.figure && !this.figure.view.destroyed) this.figure.update(dt);
  }

  /** The shop closed: its rig goes, and one still being made is let go when it comes. */
  close(): void {
    this.asking = '';
    this.figure = null;
    this.drop();
  }

  private drop(): void {
    if (this.made) this.look?.free(this.made.monk, this.made.rig);
    this.made = null;
  }
}
