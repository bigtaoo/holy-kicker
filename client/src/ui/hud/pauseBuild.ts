import { Container } from 'pixi.js';
import { t } from '../../i18n';
import { enterPanel } from '../motion/nodeTween';
import { button, keyCap } from '../widgets/button';
import { backdrop, panel } from '../widgets/panel';
import { pillTabs } from '../widgets/pillTabs';
import type { IconSheet } from './buildBar';
import { buildPage } from './buildPage';
import type { BuildReview } from './buildReview';

// The pause panel's Build tab (hudPause.ts): the same tabs as the Pause tab, the build page
// (buildPage.ts) as the run stands, and resume under it.

const W = 920;
const PAGE_W = 840;

export interface PauseBuildActions {
  resume(): void;
  /** A tap on tab `i` (0 the Pause tab). */
  tab(i: number): void;
}

/** `enter`: the panel just opened, so it pops in over a fading backdrop. */
export function pauseBuild(w: number, h: number, review: BuildReview, icons: IconSheet, keys: boolean, a: PauseBuildActions,
  enter = false): Container {
  const view = new Container();
  const shade = backdrop(w, h);
  view.addChild(shade);
  const box = new Container();
  box.position.set(w / 2, h / 2);
  const page = buildPage(review, icons, PAGE_W);
  const resume = button(t('run.resume'), 560, 150, () => a.resume());
  if (keys) keyCap(resume, 560, 150, t('common.keyEsc'));
  const items: [Container, number][] = [
    [pillTabs([t('run.paused'), t('build.tab')], 1, (i) => a.tab(i), W - 80), 150],
    [page.view, page.height + 30],
    [resume, 190],
  ];
  const boxH = items.reduce((sum, [, step]) => sum + step, 0) + 80;
  box.addChild(panel(W, boxH));
  let y = -boxH / 2 + 40;
  for (const [item, step] of items) {
    // the page draws from its top down, the rest about their middle
    item.y = item === page.view ? y : y + step / 2;
    box.addChild(item);
    y += step;
  }
  box.scale.set(Math.min(1, (h - 40) / boxH, (w - 40) / W));
  view.addChild(box);
  if (enter) enterPanel(shade, box);
  return view;
}
