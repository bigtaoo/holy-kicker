import type { Cue } from '../../audio/cues';

// The screens' sound cues, played from anywhere in the UI without carrying the Sound around:
// the shell sets the player once, as it does the button click (widgets/button.ts onButtonTap).

export type UiCue = Extract<Cue, 'uiOpen' | 'uiClose' | 'uiTab' | 'deal' | 'pick' | 'stamp' | 'coin' | 'chest' | 'levelUp'>;

let player: (cue: UiCue) => void = () => {};

export function onUiSound(fn: (cue: UiCue) => void): void {
  player = fn;
}

export function uiSound(cue: UiCue): void {
  player(cue);
}
