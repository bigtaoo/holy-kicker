import { ENGINE_VERSION } from '@hk/engine';
import { boardReplay } from './boardDocs';
import { challengeFor, misfit, playsStages } from './challenge';
import type { CloudVault } from './cloudVault';
import { holdingsOf, nearCap, unowned, type RunKind } from './owned';
import { challengeBoardId, ranks, type ReplayWire, type RunEntry } from './protocol';
import type { Deps, Reply } from './routes';
import { checkChallengeRun, checkRunPost } from './rules';

// The ranked runs' routes (docs/platforms.md "Leaderboards"): a chapter, stage or arena run for its board,
// a challenge run for its challenge's. Before a run is kept, its loadout is held against the cloud
// save its client names (owned.ts): a run claiming what the save does not own is refused; a run whose
// save cannot be read is kept, flagged `cap` when its stats come near what any save can reach. A
// challenge run outside the top RESIM_TOP enters unverified, except a share of them (SPOT_SHARE)
// re-simulated as if they ranked there, so a forged run anywhere on a board risks its refusal.

/** The share of challenge runs outside the top RESIM_TOP that are re-simulated anyway. */
export const SPOT_SHARE = 0.1;

const bad = (reason: string): Reply => ({ status: 400, body: { error: reason } });

/**
 * An install sending runs faster than RATES.install allows, whatever its address: 429, with a code
 * saying which limit it hit. A client keeps a chapter-board run refused so and resends it later; a
 * challenge run refused so is lost (the client does not resend those).
 */
export const INSTALL_LIMITED: Reply = { status: 429, body: { error: 'install rate' } };

/**
 * What the cloud save named by `code` says of the run: a fault (why its loadout is not owned), null
 * when it is owned, or undefined when there is no save to hold it against (no code, no slot of the
 * run's game, a save of an older version, or a replay of an older engine, whose config this server's
 * rules do not read).
 */
export async function loadoutFault(vault: CloudVault | undefined, code: string | null, run: RunEntry, replay: ReplayWire,
  kind: RunKind): Promise<string | null | undefined> {
  if (!vault || !code || replay.engine !== ENGINE_VERSION) return undefined;
  const slot = await vault.read(code);
  const held = slot && slot.game === (run.game ?? 'monk') ? holdingsOf(slot.save) : null;
  return held ? unowned(held, replay.config, kind) : undefined;
}

/** The run as kept: flagged `cap` when no save vouched for it and its stats come near the caps. */
async function vetted(d: Deps, code: string | null, run: RunEntry, replay: ReplayWire, kind: RunKind): Promise<RunEntry | string> {
  const fault = await loadoutFault(d.cloud?.vault, code, run, replay, kind);
  if (fault === undefined) return nearCap(replay.config, kind) ? { ...run, flag: 'cap' } : run;
  return fault === null ? run : fault;
}

/** POST /v1/runs and POST /v1/challenge/runs; null for any other request. */
export async function runRoute(method: string, path: string, body: unknown, d: Deps,
  tagOf: (install: string) => string): Promise<Reply | null> {
  if (method !== 'POST') return null;
  if (path === '/v1/runs') {
    const c = checkRunPost(body);
    if (!c.ok) return bad(c.reason);
    const { replay, cloud } = c.value;
    if (!d.allow('install', c.value.run.install)) return INSTALL_LIMITED;
    // a stage run no board takes: nothing to check, nothing kept
    const kept = !ranks(c.value.run) ? null : (d.boardReplay ?? boardReplay)(c.value.run, replay);
    const unending = c.value.run.arena || c.value.run.endless;
    const run = kept ? await vetted(d, cloud, c.value.run, kept, unending ? 'challenge' : c.value.run) : c.value.run;
    if (typeof run === 'string') return bad(`not owned: ${run}`);
    const tag = tagOf(run.install);
    const { at, ...r } = await d.store.submitRun(run, tag, kept, d.now());
    if (r.status === 'pending') d.resim.push({ kind: 'board', board: r.board, tag, at });
    return { status: 200, body: { ...r, tag } };
  }
  if (path === '/v1/challenge/runs') {
    const c = checkChallengeRun(body);
    if (!c.ok) return bad(c.reason);
    const { replay, cloud } = c.value;
    if (!d.allow('install', c.value.run.install)) return INSTALL_LIMITED;
    // held against the form its engine's clients are listed
    const challenge = challengeFor(c.value.challenge, d.now(), playsStages(replay.engine, d.stagesFrom));
    if (!challenge) return bad('closed');
    const why = misfit(challenge, c.value.run, replay);
    if (why) return bad(why);
    // a weekly's loadout is the challenge's own (misfit checked it whole): nothing of the save's to hold it against
    const run = challenge.loadout ? c.value.run : await vetted(d, cloud, c.value.run, replay, 'challenge');
    if (typeof run === 'string') return bad(`not owned: ${run}`);
    const tag = tagOf(run.install);
    const check = d.spotCheck?.() ?? false;
    const entry = { board: challengeBoardId(challenge.id, challenge.engine, run.chapter, run.game), tag, challenge: challenge.id, run,
      replay, ...(check ? { check: true as const } : {}) };
    const now = d.now();
    const r = await d.store.challengeRun(entry, now);
    if (r.status === 'pending') d.resim.push({ kind: 'challenge', board: entry.board, tag, at: now });
    return { status: 200, body: { ...r, tag } };
  }
  return null;
}
