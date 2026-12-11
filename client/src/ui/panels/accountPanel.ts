import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import type { PrivacyUi } from '../../net/privacyChoice';
import type { AdPrivacy } from '../../platform/types';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { backdrop, panel } from '../widgets/panel';
import { button, playTap } from '../widgets/button';
import { label } from '../widgets/text';
import { forgetBox, type ForgetStep } from './forgetBox';

// Settings' second panel, "Account & data", opened from the main one (settingsPanel.ts): play
// data sharing on or off beside the privacy policy (and the ad network's privacy options where
// they are due, iOS in the EEA/UK), the leaderboards on or off (apart from sharing), what is sent, and the
// install's play ID, which copies itself when tapped (players quote it in a problem report). The cloud save
// has no rows: it syncs by
// itself (docs/cloud-save.md). When it cannot, on a build that has a backend, a paper slip says why
// and when it will: the device has lost the network (it syncs the moment the network is back), or the
// device is online but the last pass could not reach the save server (it tries again each minute). The
// progress stays on the device either way. A build with no backend at all (development, WeChat,
// GameDistribution) has nothing to sync, so it shows no slip.
// Online on hosts that take them, a row redeems a gift code (giftCode.ts).
// Last, with a backend, the player can delete their data (forgetBox.ts, two confirmations; net/forgetMe.ts).

export interface AccountActions {
  /** Where the game talks to its backend, the player's privacy answer; null offline. */
  privacy: PrivacyUi | null;
  adPrivacy: AdPrivacy;
  /** Copies the play ID when it is tapped; unset where there is no clipboard. */
  copyId?: (id: string) => Promise<boolean>;
  /** Asks for a gift code and redeems it; unset where codes are not offered (giftCode.ts codesOffered). */
  redeem?: () => void;
  /** Whether the device has lost the network now (the browser's navigator.onLine); unset where it cannot tell. */
  offline?: () => boolean;
  /** Calls `changed` when the device gains or loses the network, returning the stop; the panel
   *  redraws its slip then (layout/media.ts watchNetwork). Unset where `offline` is. */
  onNetwork?: (changed: () => void) => () => void;
  /** Whether the cloud save's last pass failed (CloudSync.stalled); unset where `offline` is. */
  stalled?: () => boolean;
  /**
   * Deletes the player's data on the server and the device, then restarts the game (net/forgetMe.ts):
   * false when the server did not answer, with nothing deleted. Unset where there is no backend.
   */
  forget?: () => Promise<boolean>;
}

/** Whether the panel has anything to show (the main panel leaves its button out otherwise). */
export function accountOffered(a: AccountActions): boolean {
  return !!a.privacy || a.adPrivacy.offered() || !!a.redeem;
}

const W = 860;
const ROW = 760;

export function accountPanel(w: number, h: number, a: AccountActions, back: () => void): Container {
  const view = new Container();
  let step: ForgetStep | null = null;
  const draw = () => {
    if (view.destroyed) return;
    view.removeChildren().forEach((c) => c.destroy({ children: true }));
    view.addChild(backdrop(w, h));
    const go = (to: ForgetStep | null) => {
      step = to;
      draw();
    };
    view.addChild(
      step
        ? forgetBox(w, h, step, { next: () => go(forward(step!, a, go)), keep: () => go(null) })
        : accountBox(w, h, a, back, () => go('ask')),
    );
  };
  draw();
  // the slip comes and goes with the network while the panel is open: drawn afresh in place
  const stop = a.onNetwork?.(draw);
  if (stop) view.once('destroyed', stop);
  return view;
}

/** The step after the player confirmed `from`; the second confirmation sends the deletion, whose answer `go` shows. */
function forward(from: ForgetStep, a: AccountActions, go: (to: ForgetStep) => void): ForgetStep {
  if (from === 'ask') return 'sure';
  void (a.forget?.() ?? Promise.resolve(false)).catch(() => false).then((ok) => go(ok ? 'done' : 'failed'));
  return 'busy';
}

function accountBox(w: number, h: number, a: AccountActions, back: () => void, forget: () => void): Container {
  const box = new Container();
  box.position.set(w / 2, h / 2);
  let y = 30;
  const add = (c: Container, step: number) => {
    c.y = y + step / 2;
    box.addChild(c);
    y += step;
  };
  add(label(t('settings.account'), 64), 110);

  const p = a.privacy;
  // the offline slip first: only a build with a backend has a cloud copy to catch up with (the
  // shell passes `offline` only when the backend is reachable at all, not on a backend-blocked host)
  const waits = !p ? null : a.offline?.() ? t('settings.offlineNotice') : a.stalled?.() ? t('settings.stalledNotice') : null;
  if (waits) {
    const slip = offlineSlip(ROW, waits);
    add(slip, slip.height + 30);
  }
  const row = new Container();
  const n = (p ? 2 : 0) + (a.adPrivacy.offered() ? 1 : 0);
  const bw = (ROW - 24 * (n - 1)) / n;
  if (p) {
    const on = p.sharing();
    row.addChild(button(on ? t('settings.shareOn') : t('settings.shareOff'), bw, 110, () => p.set(!on), {
      fill: on ? COLORS.saffron : COLORS.panelLocked,
      textFill: on ? COLORS.outline : COLORS.text,
      size: 48,
    }));
    row.addChild(button(t('settings.policy'), bw, 110, () => p.openPolicy(), { fill: COLORS.panelLocked, size: 48 }));
  }
  if (a.adPrivacy.offered())
    row.addChild(button(t('settings.adPrivacy'), bw, 110, () => a.adPrivacy.open(), { fill: COLORS.panelLocked, size: 48 }));
  row.children.forEach((b, i) => (b.x = (i - (n - 1) / 2) * (bw + 24)));
  // a backend brings the two privacy buttons, and without one the panel is offered only with
  // the ad network's (accountOffered; gift codes need the backend too), so the row is never empty
  add(row, 140);
  if (p) {
    const on = p.boards();
    add(button(on ? t('settings.boardsOn') : t('settings.boardsOff'), ROW, 110, () => p.setBoards(!on), {
      fill: on ? COLORS.saffron : COLORS.panelLocked,
      textFill: on ? COLORS.outline : COLORS.text,
      size: 48,
    }), 140);
  }

  if (a.redeem) add(button(t('codes.button'), ROW, 110, a.redeem, { fill: COLORS.panelLocked, size: 48 }), 140);

  const style = { wordWrap: true, wordWrapWidth: W - 100, breakWords: true };
  if (p) {
    const notice = label(t('settings.dataNotice'), 48, COLORS.dim, style);
    add(notice, notice.height + 30);
    const id = p.id();
    if (id) {
      const line = label(t('settings.playId', { id }), 48, a.copyId ? COLORS.text : COLORS.dim, style);
      if (a.copyId) {
        const copy = a.copyId;
        line.eventMode = 'static';
        line.cursor = 'pointer';
        line.on('pointertap', () => {
          playTap();
          void copy(id);
        });
      }
      add(line, line.height + 30);
    }
    if (a.forget) add(button(t('settings.forget'), ROW, 110, forget, { fill: COLORS.panelLocked, textFill: COLORS.danger, size: 48 }), 140);
  }

  y += 30;
  add(button(t('common.back'), 400, 110, back, { fill: COLORS.panelLocked }), 110);
  const boxH = y + 50;
  box.children.forEach((c) => (c.y -= boxH / 2));
  box.addChildAt(panel(W, boxH), 0);
  box.scale.set(Math.min(1, (h - 40) / boxH));
  return box;
}

/** A paper slip with a quiet cloud and why the sync waits (`line`), centred on its own origin. */
function offlineSlip(w: number, line: string): Container {
  const c = new Container();
  const pad = 36;
  const cloud = 96;
  const text = label(line, 48, TEMPLE.ink, { wordWrap: true, wordWrapWidth: w - cloud - pad * 3, breakWords: true, align: 'left' });
  const h = Math.max(text.height, cloud) + pad * 2;
  c.addChild(new Graphics().roundRect(-w / 2, -h / 2, w, h, 22).fill(TEMPLE.paper).stroke({ width: 6, color: TEMPLE.outline }));
  // a cloud of three puffs, drawn muted: nothing is wrong, the sync only waits
  const g = new Graphics();
  const cx = -w / 2 + pad + cloud / 2;
  for (const [x, y, r] of [[-22, 8, 22], [4, -6, 28], [28, 10, 20]] as const) g.circle(cx + x, y, r);
  g.rect(cx - 22, 8, 50, 22);
  g.fill(TEMPLE.inkMuted);
  c.addChild(g);
  text.anchor.set(0, 0.5);
  text.x = -w / 2 + pad * 2 + cloud;
  c.addChild(text);
  return c;
}
