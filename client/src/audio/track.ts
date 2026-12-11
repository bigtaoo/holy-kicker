import { mapOf } from '@hk/engine/chapters';
import { isBossWave } from '@hk/engine/systems/waves';
import type { Track } from './samples';

/** The later maps' own battle music (by map, 1-based); maps 1 and 2 play music.battle. */
const MAP_TRACKS: Readonly<Record<number, Track>> = { 3: 'snow', 4: 'market', 5: 'peak' };

/** What a run plays: the boss's music on the mid-boss and boss waves (through to the results),
 *  else its map's (MusicPlayer falls back to the battle music for a track that did not ship). */
export function runTrack(run: { readonly chapter: number; readonly waves: number }, wave: number): Track {
  if (run.waves > 0 && isBossWave(wave, run.waves)) return 'boss';
  return MAP_TRACKS[mapOf(run.chapter)] ?? 'battle';
}
