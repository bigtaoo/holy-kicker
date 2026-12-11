import { Container } from 'pixi.js';
import { t } from '../../i18n';
import { COLORS } from '../widgets/colors';
import { panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { label } from '../widgets/text';

// "Delete my data" in Account & data (accountPanel.ts): two confirmations, the second plainer than
// the first, then the deletion (net/forgetMe.ts). The keep button stands where the delete one
// stood a moment before, so a second tap in the same place keeps the data rather than deleting
// it. Done, the game reloads by itself; when the server did not answer, nothing was deleted and
// the panel says so.

/** Where the deletion stands: asked once, asked again, sent, deleted (the reload is coming), not reached. */
export type ForgetStep = 'ask' | 'sure' | 'busy' | 'done' | 'failed';

export interface ForgetMoves {
  /** The player confirmed this step: on to the next one. */
  next: () => void;
  /** Back to the account panel, nothing deleted. */
  keep: () => void;
}

const W = 860;
const ROW = 760;

/** The box for `step`, centred on (w/2, h/2) and scaled to fit the height. */
export function forgetBox(w: number, h: number, step: ForgetStep, m: ForgetMoves): Container {
  const box = new Container();
  box.position.set(w / 2, h / 2);
  let y = 30;
  const add = (c: Container, gap: number) => {
    c.y = y + c.height / 2;
    box.addChild(c);
    y += c.height + gap;
  };
  const style = { wordWrap: true, wordWrapWidth: W - 100, breakWords: true };
  const title = step === 'sure' ? t('settings.forgetSure') : t('settings.forgetTitle');
  add(label(title, step === 'sure' ? 56 : 64, COLORS.text, style), 40);
  const body = {
    ask: t('settings.forgetBody'),
    sure: null,
    busy: t('settings.forgetBusy'),
    done: t('settings.forgetDone'),
    failed: t('settings.forgetFailed'),
  }[step];
  if (body) add(label(body, 48, step === 'ask' ? COLORS.dim : COLORS.text, style), 50);

  const kill = (text: string) => button(text, (ROW - 24) / 2, 110, m.next, { fill: COLORS.danger, size: 48 });
  const keep = () =>
    button(t('settings.forgetKeep'), (ROW - 24) / 2, 110, m.keep, { fill: COLORS.saffron, textFill: COLORS.outline, size: 48 });
  if (step === 'ask' || step === 'sure') {
    // the delete button swaps sides between the two steps, so a double tap lands on keep
    const pair = new Container();
    const [left, right] = step === 'ask' ? [kill(t('settings.forgetGo')), keep()] : [keep(), kill(t('settings.forgetAll'))];
    left.x = -(ROW + 24) / 4;
    right.x = (ROW + 24) / 4;
    pair.addChild(left, right);
    add(pair, 40);
  } else if (step === 'failed') {
    add(button(t('common.back'), 400, 110, m.keep, { fill: COLORS.panelLocked }), 40);
  }
  const boxH = y + 10;
  box.children.forEach((c) => (c.y -= boxH / 2));
  box.addChildAt(panel(W, boxH), 0);
  box.scale.set(Math.min(1, (h - 40) / boxH));
  return box;
}
