import { achievementProgress, type AchievementKind } from '../../meta/achievements';
import type { SaveData } from '../../meta/save';
import type { KeyValueStore } from '../../meta/saveStore';
import type { GameService } from '../types';
import type { HKNative } from './bridge';

// Game Center's leaderboards and achievements, and Apple's rating prompt, through the shell
// (bridge v8, GameCenter.swift; docs/ios.md "Game Center"). Both are read from the save as it is
// committed: what it holds now is sent, and only what changed since the last send, so a commit in
// the lobby costs nothing. The ids are the ones made in App Store Connect (docs/store.md "Game
// Center"); a new one goes there first, then here.

/** The leaderboards, each a number the save already keeps (higher is better). */
export const GC_BOARDS = {
  /** Stars won in all chapters, normal and hard (60 each). */
  'hk.stars': (s: SaveData) => s.stars.reduce((a, b) => a + b, 0) + s.hardStars.reduce((a, b) => a + b, 0),
  /** The arena's best run, in waves. */
  'hk.arena': (s: SaveData) => s.arenaBest.waves,
  /** Enemies defeated, all runs together. */
  'hk.kills': (s: SaveData) => s.kills,
} as const;

/** The achievements: a few of the game's own goals (meta/achievements.ts), with their progress. */
export const GC_ACHIEVEMENTS: readonly { id: string; kind: AchievementKind; n: number }[] = [
  { id: 'hk.clear1', kind: 'clear', n: 1 },
  { id: 'hk.clear5', kind: 'clear', n: 5 },
  { id: 'hk.clear10', kind: 'clear', n: 10 },
  { id: 'hk.clear20', kind: 'clear', n: 20 },
  { id: 'hk.hard1', kind: 'hard', n: 1 },
  { id: 'hk.hard10', kind: 'hard', n: 10 },
  { id: 'hk.kills10k', kind: 'kills', n: 10_000 },
  { id: 'hk.kills200k', kind: 'kills', n: 200_000 },
  { id: 'hk.runs100', kind: 'runs', n: 100 },
  { id: 'hk.monks3', kind: 'monks', n: 3 },
  { id: 'hk.streak7', kind: 'streak', n: 7 },
  { id: 'hk.mastered1', kind: 'mastered', n: 1 },
];

/** What Game Center hears from a save: each board's score and each achievement's percent (whole, 0..100). */
export function gameCenterReport(save: SaveData): { scores: Record<string, number>; achievements: Record<string, number> } {
  const scores: Record<string, number> = {};
  for (const [id, of] of Object.entries(GC_BOARDS)) scores[id] = Math.max(0, Math.floor(of(save)));
  const achievements: Record<string, number> = {};
  for (const a of GC_ACHIEVEMENTS) achievements[a.id] = Math.min(100, Math.floor((achievementProgress(save, a.kind) * 100) / a.n));
  return { scores, achievements };
}

/** Days between two rating prompts asked for (Apple shows at most three a year whatever we ask). */
export const REVIEW_GAP_DAYS = 60;
/** How long after the moment of success the prompt comes up (ms): the results show first. */
export const REVIEW_DELAY_MS = 2500;
const REVIEW_KEY = 'hk:reviewAsked';

export class GameCenterService implements GameService {
  /** What was last sent; empty until the player is signed in, and again after a sign-in. */
  private sent: Record<string, number> = {};
  private last: SaveData | null = null;

  constructor(
    private readonly native: Partial<HKNative>,
    private readonly storage: KeyValueStore,
    private readonly signedIn: () => boolean,
    private readonly now: () => number = Date.now,
  ) {}

  saved(save: SaveData): void {
    this.last = save;
    if (!this.signedIn() || typeof this.native.gameCenterReport !== 'function') return;
    const { scores, achievements } = gameCenterReport(save);
    const newScores: Record<string, number> = {};
    for (const [id, v] of Object.entries(scores)) if (v > 0 && v > (this.sent[id] ?? 0)) newScores[id] = this.sent[id] = v;
    const newAchievements: Record<string, number> = {};
    for (const [id, v] of Object.entries(achievements)) if (v > 0 && v > (this.sent[id] ?? 0)) newAchievements[id] = this.sent[id] = v;
    if (Object.keys(newScores).length || Object.keys(newAchievements).length) {
      this.native.gameCenterReport.call(this.native, newScores, newAchievements);
    }
  }

  /** Game Center's account changed: a player who signed in hears the whole save once. */
  accountChanged(): void {
    this.sent = {};
    if (this.last) this.saved(this.last);
  }

  askReview(): void {
    if (typeof this.native.askReview !== 'function') return;
    const asked = Number(this.storage.getItem(REVIEW_KEY) ?? 0);
    const now = this.now();
    if (asked > 0 && now - asked < REVIEW_GAP_DAYS * 86_400_000) return;
    this.storage.setItem(REVIEW_KEY, String(now));
    setTimeout(() => this.native.askReview?.call(this.native), REVIEW_DELAY_MS);
  }
}

/** The service on a shell that has it (bridge v8), else null. */
export function gameCenterService(native: Partial<HKNative> | null, storage: KeyValueStore, signedIn: () => boolean): GameCenterService
  | null {
  if (!native || (native.v ?? 0) < 8 || typeof native.gameCenterReport !== 'function') return null;
  return new GameCenterService(native, storage, signedIn);
}
