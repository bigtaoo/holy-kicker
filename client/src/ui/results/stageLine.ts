import { Container } from 'pixi.js';
import type { StageNote } from '../../meta/progress';
import { stageString } from '../hud/stageString';
import { StageStringView } from '../hud/stageStringView';

/** A stage's string of yards as its run left it (ui/hud/stageString.ts), large and centred: the results' own size. */
export function stageLine(y: Pick<StageNote, 'n' | 'total' | 'done'>): Container {
  const string = new StageStringView();
  string.set(y.n, y.total, y.done);
  const c = new Container();
  c.addChild(string.view);
  // its own length, not the yards' full one: a won stage's string is the short one of the hall
  c.pivot.x = stageString(y.n, y.total, y.done).w / 2;
  c.scale.set(1.45);
  return c;
}
