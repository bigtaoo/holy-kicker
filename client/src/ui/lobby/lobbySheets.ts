import type { Container } from 'pixi.js';
import { MONK_IDS } from '@hk/engine';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { buyDye, dyeBlock, dyePrice, dyeShopOpen, wearDye } from '../../meta/dyes';
import { chooseForm } from '../../meta/mastery';
import { buyMonk, chooseMonk, monkPrice } from '../../meta/monks';
import type { SaveData } from '../../meta/save';
import type { IconSheet } from '../hud/buildBar';
import { formPanel } from '../gear/formPanel';
import type { LobbyTrack } from '../economy/lobbyEconomy';
import { dyePanel } from '../panels/dyePanel';
import { monkPanel } from '../panels/monkPanel';
import type { DyeSheet } from './dyeSheet';
import type { UiFrame } from '../layout/uiLayout';

// The lobby's sheets over the Play tab: the monk panel (from the avatar), a monk's dye shop (from
// his row there, docs/economy.md "Robe dyes") and the chosen relic's form panel (from its badge,
// docs/mastery.md Part 2). Changes go back to the lobby,
// which stores them and redraws; the sheet stays open until Back.

export type Sheet = 'monks' | 'forms' | 'dyes';

export interface SheetDeps {
  save: SaveData;
  icons: IconSheet;
  change: (save: SaveData) => void;
  toast(text: string): void;
  track: LobbyTrack;
  /** The dye shop's state; null where there is none (the corgi build). */
  dyes: DyeSheet | null;
  /** Shows another sheet (the dye shop and back). */
  open: (sheet: Sheet) => void;
  close: () => void;
}

export function lobbySheet(sheet: Sheet, f: UiFrame, d: SheetDeps): Container {
  const s = d.save;
  if (sheet === 'dyes' && d.dyes) return dyeSheet(f, d, d.dyes);
  if (sheet === 'forms')
    return formPanel(f.w, f.h, s, s.relic, d.icons, { choose: (form) => d.change(chooseForm(s, s.relic, form)), close: d.close });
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
    dye: d.dyes ?
      (id) => {
        if (!dyeShopOpen(s)) return d.toast(t('dye.opens', { n: BALANCE.dyes.opens }));
        d.dyes!.open(id, s.dyes.worn[MONK_IDS.indexOf(id)] ?? 0);
        d.open('dyes');
      } :
      undefined,
    close: d.close,
  });
}

function dyeSheet(f: UiFrame, d: SheetDeps, dyes: DyeSheet): Container {
  const s = d.save;
  const monk = dyes.monk;
  const now = Date.now();
  const back = () => {
    dyes.close();
    d.open('monks');
  };
  const { view, figure } = dyePanel(f.w, f.h, s, now, monk, dyes.pick, dyes.rig(), d.icons, {
    // trying a dye on changes no save: only the sheet redraws
    pick: (worn) => {
      dyes.pick = worn;
      d.open('dyes');
    },
    // a dye bought is worn at once (meta/dyes.ts buyDye), at the tap's time: the shop may have turned a season since it was drawn
    buy: (i) => {
      const at = Date.now();
      const block = dyeBlock(s, at, monk, i);
      const next = buyDye(s, at, monk, i);
      const price = dyePrice(i);
      // short of jade or copper says so; one gone off sale or already owned just redraws
      if (!next) return block === 'jade' ? d.toast(t('shop.noJade')) : block === 'copper' ? d.toast(t('gear.noCopper')) : d.open('dyes');
      d.change(next);
      d.track('buy', { item: 'dye', monk, dye: BALANCE.dyes.list[i].id, spent: price.jade ?? price.copper ?? 0 });
    },
    wear: (worn) => {
      const next = wearDye(s, Date.now(), monk, worn);
      if (next !== s) d.change(next);
    },
    back,
  });
  dyes.figure = figure;
  return view;
}
