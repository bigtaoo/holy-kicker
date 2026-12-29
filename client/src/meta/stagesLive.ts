import { stageForm } from '@hk/protocol';
import { ENGINE_VERSION } from '../engineVersion';

// Whether the player's path is the yard stages of docs/yard-design.md (section 9), and not the open-field
// chapters. `stagesLive()` is the one question the rest of the client asks. What it answers:
//   - STAGES_SHIPPED: what every build plays, the release switch (docs/release.md "Release day of the yard stages");
//   - in development `?stages` plays them whatever the constant says; no release bundle reads it (check:releaseswitches);
//   - over both, the operator can send a build back to the open field without a deploy (net/gate.ts `field`).
// The save holds both forms' progress (stages.ts, stageClear.ts), so switching either way loses nothing.

/** The release switch: true ships the yard stages. Off, the operator's way back does nothing and every release plays the open field. */
const STAGES_SHIPPED: boolean = false;

let asked: boolean | null = null;
let sentBack = false;
let askedChallenges: boolean | null = null;

/** boot.ts reads the URL's `?stages`; a test sets it by hand. */
export function setStagesLive(v: boolean): void {
  asked = v;
}

/** The kill switch's answer (net/gate.ts). Only between runs: boot.ts sets it before the first screen and in the lobby. */
export function setSentBack(v: boolean): void {
  sentBack = v;
}

export const stagesLive = (): boolean => (import.meta.env.DEV && asked !== null ? asked : STAGES_SHIPPED) && !sentBack;

/**
 * Whether the challenges are yard stages (docs/live-ops.md "As stages") and not an open field: the release
 * switch they share (protocol STAGE_CHALLENGES_FROM), or in development `?challenge` (`made`) with `?stages`.
 * The release switch goes by the engine alone, not by `stagesLive()`: a player sent back to the open field gets
 * the same daily and weekly as everyone on that engine, since a board holds one form only.
 */
export const stageChallenges = (made = false): boolean => {
  const own = import.meta.env.DEV && askedChallenges !== null ? askedChallenges : stageForm(ENGINE_VERSION, ENGINE_VERSION);
  return own || (made && stagesLive());
};

/** A test states the challenges' form by hand (testkit/seedRandom.ts); null hands it back to the release switch. */
export function setStageChallenges(v: boolean | null): void {
  askedChallenges = v;
}
