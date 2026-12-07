import { Container, type Application } from 'pixi.js';
import { t } from '../../i18n';
import { computeViewport } from '../../game/viewport';
import type { PrivacyUi } from '../../net/privacyChoice';
import type { Insets } from '../../platform/types';
import { uiFrame } from '../layout/uiLayout';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { label } from '../widgets/text';
import { panel } from '../widgets/panel';

// What the player sees of the privacy rules (meta/privacy.ts), with as few taps as the law allows:
// outside the EEA a toast that needs none, shown once over the first run; inside it a card at the
// foot of the lobby that asks once and keeps nothing else from working while it waits.

/** Seconds before the toast fades in (the run is just appearing), how long it stays, its fades. */
const TOAST_AFTER = 2;
const TOAST_FOR = 8;
const FADE = 0.6;
/** The toast's centre from the top of the frame, below the wave counter and the pause button. */
const TOAST_Y = 480;

/**
 * Shows the one-time data toast over whatever is on screen; it cannot be tapped and goes by itself.
 * Its clock stands still while `hold` says so (the first run's move hint, or a pause panel, which it would cover);
 * `shown` runs once, when it starts to fade in.
 */
export function privacyToast(app: Application, insets: () => Insets, hold: () => boolean, shown: () => void): void {
  const view = new Container();
  view.eventMode = 'none';
  const text = label(t('privacy.toast'), 48, COLORS.text, { wordWrap: true, wordWrapWidth: 920, breakWords: true });
  view.addChild(panel(text.width + 80, text.height + 50), text);
  const layer = new Container();
  layer.addChild(view);
  let age = 0;
  const tick = () => {
    if (hold()) {
      // still hidden, or faded back out if the hint came up after it
      age = Math.min(age, TOAST_AFTER);
      layer.alpha = 0;
      return;
    }
    const before = age;
    age += app.ticker.deltaMS / 1000;
    if (before <= TOAST_AFTER && age > TOAST_AFTER) shown();
    const left = TOAST_AFTER + TOAST_FOR - age;
    if (left <= 0) {
      app.ticker.remove(tick);
      layer.destroy({ children: true });
      return;
    }
    const f = uiFrame(computeViewport(app.screen.width, app.screen.height), insets());
    layer.position.set(f.x, f.y);
    layer.scale.set(f.scale);
    // high, under the HUD's top rows: the first run's move hint and its keys fill the lower third
    view.position.set(f.w / 2, TOAST_Y);
    layer.alpha = Math.max(0, Math.min(1, (age - TOAST_AFTER) / FADE, left / FADE));
    // the run and its HUD are added after this; stay on top of them
    if (app.stage.children[app.stage.children.length - 1] !== layer) app.stage.addChild(layer);
  };
  app.ticker.add(tick);
}

/** `p` with `after` run after each answer (the lobby redraws itself then). */
export function watched(p: PrivacyUi | null, after: () => void): PrivacyUi | null {
  return p && {
    asking: () => p.asking(),
    sharing: () => p.sharing(),
    set: (on) => {
      p.set(on);
      after();
    },
    boards: () => p.boards(),
    setBoards: (on) => {
      p.setBoards(on);
      after();
    },
    openPolicy: () => p.openPolicy(),
    id: () => p.id(),
  };
}

/** The lobby's consent card, centred on `y`: read the policy first, no thanks, or allow (at the right). */
export function consentCard(w: number, y: number, privacy: PrivacyUi): Container {
  const card = new Container();
  card.position.set(w / 2, y);
  const text = label(t('privacy.ask'), 48, COLORS.text, { wordWrap: true, wordWrapWidth: 940, breakWords: true });
  const h = text.height + 210;
  card.addChild(panel(1000, h));
  text.y = -h / 2 + 30 + text.height / 2;
  card.addChild(text);
  const row = h / 2 - 85;
  const pick = (on: boolean) => () => privacy.set(on);
  const allow = button(t('privacy.allow'), 340, 110, pick(true), { fill: COLORS.saffron, textFill: COLORS.outline, size: 48 });
  const decline = button(t('privacy.decline'), 320, 110, pick(false), { fill: COLORS.panelLocked, size: 48 });
  const policy = button(t('privacy.link'), 240, 110, () => privacy.openPolicy(), { fill: COLORS.panelLocked, size: 48 });
  policy.position.set(-340, row);
  decline.position.set(-40, row);
  allow.position.set(300, row);
  card.addChild(allow, decline, policy);
  return card;
}
