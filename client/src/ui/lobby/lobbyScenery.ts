import type { Container, Renderer, Texture } from 'pixi.js';
import type { Tab } from '../../meta/progress';
import { THEME } from '../../theme';
import type { UiFrame } from '../layout/uiLayout';
import { stageTint } from './lobbyAmbient';
import { menuBackdrop, scenery } from './lobbyBars';
import { isWide } from './lobbyLayout';

/** How much of the background lies over a landscape menu tab's stage. */
const MENU_STAGE_VEIL = 0.62;

/**
 * The courtyard: in daylight where the monk stands on it (Play, and Gear's paper doll), out of
 * focus and dark behind the panels of Shop, Train and Codex (baked on first use).
 */
export function lobbyScenery(f: UiFrame, tab: Tab, chapter: number, renderer: Renderer, backdrop: Texture | null): Container {
  if (!backdrop) return scenery(f, null);
  const day = tab === 'play' || tab === 'gear';
  const tint = stageTint(THEME === 'corgi', chapter);
  const wide = isWide(f.w, f.h);
  if (day) return scenery(f, backdrop, false, tint);
  const menuBack = menuBackdrop(renderer, backdrop, wide);
  // a landscape frame blurs the painting into a dark void: there the menu panels stand on the
  // daylight stage under a veil instead, so the place still shows round them
  return wide ? scenery(f, backdrop, false, tint, MENU_STAGE_VEIL) : scenery(f, menuBack, true, tint);
}
