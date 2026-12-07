import { Container } from 'pixi.js';
import { t } from '../../i18n';
import {
  ACTIONS, DEFAULT_KEYS, DEFAULT_PAD, changedOnly, keyBinds, padBinds, rebind, type Action,
} from '../../game/input/bindings';
import type { Captured, InputHub } from '../../game/input/inputHub';
import type { Prefs } from '../../meta/prefs';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { buttonName, keyName } from './controlNames';
import { choices, redrawing, settingsPage } from './optionRows';

// The controls page (docs/design.md "Controls"), from the settings' entry grid: a tab each for the
// keyboard and the gamepad, a row per action with its two binds. Tapping a bind waits for the next
// key or button (InputHub.capture); one another action held moves over to it, so nothing is bound
// twice and the toast says which action it came from. The page draws itself again in place, and
// stops waiting when it is closed.

export type ControlsTab = 'keyboard' | 'gamepad';
const TABS: readonly ControlsTab[] = ['keyboard', 'gamepad'];

export interface ControlsActions {
  prefs: { get(): Prefs; set(patch: Partial<Prefs>): void };
  input: Pick<InputHub, 'padUsed' | 'padId' | 'capture'>;
  /** The Holy Kick prototype's key is listed (?kick). */
  kick: boolean;
  toast(text: string): void;
  back(): void;
}

/** The tab shown first: the one last open, else the pad's when one has been used. */
let lastTab: ControlsTab | null = null;

const ROW_W = 760;
const GAP = 100;

function actionName(a: Action): string {
  return a === 'kick' ? t('controls.kick') : t(`controls.action.${a}`);
}

export function controlsPanel(w: number, h: number, a: ControlsActions): Container {
  const wide = w > h;
  let tab: ControlsTab = lastTab ?? (a.input.padUsed ? 'gamepad' : 'keyboard');
  let waiting: { action: Action; slot: number } | null = null;
  let cancel: (() => void) | null = null;
  const stop = () => {
    cancel?.();
    cancel = null;
    waiting = null;
  };
  const actions = ACTIONS.filter((x) => x !== 'kick' || a.kick);

  const view = redrawing((again) => {
    const pad = tab === 'gamepad';
    const keys = keyBinds(a.prefs.get().keys);
    const buttons = padBinds(a.prefs.get().pad);
    const nameOf = (i: string | number) => (typeof i === 'number' ? buttonName(i, a.input.padId) : keyName(i));
    const cancelName = () => (pad ? nameOf(buttons.back[0] ?? 1) : keyName('Escape'));

    const done = (c: Captured) => {
      const at = waiting;
      stop();
      if (!at) return again();
      if (pad && 'button' in c) {
        // the back button gives up (unless back itself is being bound)
        if (at.action !== 'back' && buttons.back.includes(c.button)) return again();
        const next = rebind(buttons, at.action, at.slot, c.button);
        swappedToast(buttons, next, at.action);
        a.prefs.set({ pad: changedOnly(next, DEFAULT_PAD) });
      } else if (!pad && 'key' in c) {
        if (c.key === 'Escape') return again();
        const next = rebind(keys, at.action, at.slot, c.key);
        swappedToast(keys, next, at.action);
        a.prefs.set({ keys: changedOnly(next, DEFAULT_KEYS) });
      }
      // an input from the other device gives up too
      again();
    };
    const swappedToast = <T>(before: Record<Action, T[]>, after: Record<Action, T[]>, own: Action) => {
      const other = actions.find((x) => x !== own && before[x].join() !== after[x].join());
      if (other) a.toast(t('controls.swapped', { action: actionName(other) }));
    };

    const tapBind = (action: Action, slot: number) => {
      stop();
      waiting = { action, slot };
      cancel = a.input.capture(done);
      again();
    };

    const bindRow = (action: Action): Container => {
      const row = new Container();
      const list: (string | number)[] = pad ? buttons[action] : keys[action];
      const nameW = 320;
      const head = fit(label(actionName(action), 48), nameW);
      head.x = -ROW_W / 2 + head.width / 2;
      row.addChild(head);
      const bw = (ROW_W - nameW - 2 * 24) / 2;
      for (let slot = 0; slot < 2; slot++) {
        const on = waiting?.action === action && waiting.slot === slot;
        const input = list[slot];
        const text = on ? '…' : input === undefined ? '—' : nameOf(input);
        const b = button(text, bw, 100, () => tapBind(action, slot), {
          fill: on ? COLORS.saffron : COLORS.panelLocked,
          textFill: on ? COLORS.outline : COLORS.text,
          size: 48,
        });
        b.label = `bind:${action}:${slot}`;
        b.x = -ROW_W / 2 + nameW + 24 + bw / 2 + slot * (bw + 24);
        row.addChild(b);
      }
      return row;
    };

    const width = wide ? 2 * ROW_W + GAP + 100 : ROW_W + 100;
    return settingsPage(w, h, width, t('controls.title'), (rows) => {
      rows.add(choices(TABS, (x) => t(`controls.${x}`), tab, (x) => {
        if (x === tab) return;
        stop();
        tab = lastTab = x;
        again();
      }, wide ? 2 * ROW_W + GAP : ROW_W), 140);
      const status = waiting
        ? t(pad ? 'controls.pressPad' : 'controls.pressKey', { cancel: cancelName() })
        : pad && !a.input.padUsed ? t('controls.noPad') : '';
      rows.add(fit(label(status, 48, waiting ? COLORS.gold : COLORS.dim), width - 80), 80);
      if (wide) {
        // two columns: a landscape frame (1440 tall) has the width and not the height
        const half = Math.ceil(actions.length / 2);
        for (let i = 0; i < half; i++) {
          const line = new Container();
          [actions[i], actions[i + half]].forEach((action, col) => {
            if (!action) return;
            const r = bindRow(action);
            r.x = (col - 0.5) * (ROW_W + GAP);
            line.addChild(r);
          });
          rows.add(line, 120);
        }
      } else {
        for (const action of actions) rows.add(bindRow(action), 120);
      }
      rows.gap(20);
      const reset = button(t('controls.reset'), 500, 100, () => {
        stop();
        a.prefs.set(pad ? { pad: {} } : { keys: {} });
        again();
      }, { fill: COLORS.panelLocked, size: 48 });
      reset.label = 'reset';
      rows.add(reset, 110);
    }, () => {
      stop();
      a.back();
    });
  });
  view.once('destroyed', stop);
  return view;
}
