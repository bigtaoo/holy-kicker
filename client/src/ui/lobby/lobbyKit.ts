// The lobby's parts the first screen does not draw: the Train, Gear and Codex tabs, the merge
// effect, settings, the monk/form/dye sheets and the economy's panels. One chunk, fetched as the
// lobby comes up (lobbyParts.ts), so the first screen's download stays small (build/firstLoad.mjs).

export { modalPanel } from '../economy/economyModals';
export { gearOverlay, gearTab } from '../gear/gearTab';
export { MergeView } from '../gear/MergeView';
export { trainTab } from '../train/trainTab';
export { codexTab, codexWidth } from './codexTab';
export { codexSwitch, foesTab } from './foesTab';
export { synergyTab } from './synergyTab';
export { lobbySettings } from './lobbySettings';
export { lobbySheet } from './lobbySheets';
