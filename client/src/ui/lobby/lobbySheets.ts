import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { chooseForm } from '../../meta/mastery';
import { buyMonk, chooseMonk, monkPrice } from '../../meta/monks';
import type { SaveData } from '../../meta/save';
import type { IconSheet } from '../hud/buildBar';
import { formPanel } from '../gear/formPanel';
import type { LobbyTrack } from '../economy/lobbyEconomy';
import { monkPanel } from '../panels/monkPanel';
import type { UiFrame } from '../layout/uiLayout';

// The lobby's two sheets over the Play tab: the monk panel (from the avatar) and the chosen
// relic's form panel (from its badge, docs/mastery.md Part 2). Changes go back to the lobby,
// which stores them and redraws; the sheet stays open until Back.

export type Sheet = 'monks' | 'forms';

export interface SheetDeps {
  save: SaveData;
  icons: IconSheet;
  change(save: SaveData): void;
  toast(text: string): void;
  track: LobbyTrack;
  close(): void;
}

export function lobbySheet(sheet: Sheet, f: UiFrame, d: SheetDeps): Container {
  const s = d.save;
  if (sheet === 'forms') return formPanel(f.w, f.h, s, s.relic, d.icons, { choose: (form) => d.change(chooseForm(s, s.relic, form)), close: d.close });
  return monkPanel(f.w, f.h, s, d.icons, {
    choose: (id) => d.change(chooseMonk(s, id)),
    // buying a monk plays him at once
    buy: (id) => {
      const next = buyMonk(s, id);
      if (!next) return d.toast(t('shop.noJade'));
      d.change(next);
      d.track('buy', { item: 'monk', monk: id, spent: monkPrice(id) });
      d.toast(t('monk.joined', { name: t(`monk.${id}.name`) }));
    },
    close: d.close,
  });
}
