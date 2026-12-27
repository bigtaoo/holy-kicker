// Whether the lobby shows and plays the yard stages (docs/yard-design.md section 9) in place of the open-field
// chapters. Not for players yet: only a development build's `?stages` turns it on. At release `stagesLive` answers
// true and the switch goes; what else has to change then is listed in docs/yard-design.md section 9.

import { stageForm } from '@hk/protocol';
import { ENGINE_VERSION } from '../engineVersion';

let on = false;

/** boot.ts reads the URL's switch; a test sets it by hand. */
export function setStagesLive(v: boolean): void {
  on = v;
}

export const stagesLive = (): boolean => import.meta.env.DEV && on;

/**
 * Whether a challenge this device makes up is a stage, as the server would list it to this engine: by the release
 * switch they share (protocol STAGE_CHALLENGES_FROM), or in development `?challenge` (`made`) with `?stages`.
 */
export const stageChallenges = (made = false): boolean => stageForm(ENGINE_VERSION, ENGINE_VERSION) || (made && stagesLive());
