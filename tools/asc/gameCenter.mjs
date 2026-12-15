// Holy Kicker's Game Center leaderboards and achievements in App Store Connect (docs/store.md
// "Game Center"): made once with their en-US and zh-Hans texts and the achievements' badges
// (tools/asc/badges.py); a run again adds only what is missing. The ids are the ones the game
// sends (client/src/platform/ios/gameServices.ts). They go live with the next app version that
// lists them under its Game Center section, after App Review.
//
//   node tools/asc/gameCenter.mjs           show what exists and what would be made
//   node tools/asc/gameCenter.mjs --apply   make the missing ones
import { readFileSync, statSync } from 'node:fs';
import { all, APP_ID, asc, uploadParts } from './ascApi.mjs';

const BADGES = new URL('../../art/store/ios/gamecenter/', import.meta.url);

const BOARDS = [
  {
    id: 'hk.stars',
    ref: 'Stars',
    en: { name: 'Stars', one: ' star', many: ' stars' },
    zh: { name: '星星总数', one: ' 颗星', many: ' 颗星' },
  },
  {
    id: 'hk.arena',
    ref: 'Arena waves',
    en: { name: 'Arena', one: ' wave', many: ' waves' },
    zh: { name: '竞技场', one: ' 波', many: ' 波' },
  },
  {
    id: 'hk.kills',
    ref: 'Enemies defeated',
    en: { name: 'Enemies Defeated', one: ' enemy', many: ' enemies' },
    zh: { name: '击败妖怪', one: ' 只', many: ' 只' },
  },
];

// points: 1000 at most in all, 100 at most each
const ACHIEVEMENTS = [
  { id: 'hk.clear1', points: 10, en: ['First Steps', 'Clear chapter 1.'], zh: ['初出山门', '通关第 1 章。'] },
  { id: 'hk.clear5', points: 50, en: ['Five Lands Deep', 'Clear chapter 5.'], zh: ['深入五境', '通关第 5 章。'] },
  { id: 'hk.clear10', points: 100, en: ['Halfway to the Peak', 'Clear chapter 10.'], zh: ['半山之路', '通关第 10 章。'] },
  { id: 'hk.clear20', points: 100, en: ['Demon Peak', 'Clear chapter 20.'], zh: ['踏破魔窟', '通关第 20 章。'] },
  { id: 'hk.hard1', points: 50, en: ['Hard as Iron', 'Clear chapter 1 in hard mode.'], zh: ['铁打的和尚', '通关第 1 章困难模式。'] },
  { id: 'hk.hard10', points: 100, en: ['Lion’s Roar', 'Clear chapter 10 in hard mode.'], zh: ['狮子吼', '通关第 10 章困难模式。'] },
  { id: 'hk.kills10k', points: 25, en: ['Ten Thousand Ghosts', 'Defeat 10,000 enemies.'], zh: ['万鬼辟易', '累计击败 10,000 只妖怪。'] },
  {
    id: 'hk.kills200k',
    points: 100,
    en: ['Thunder of the Vajra', 'Defeat 200,000 enemies.'],
    zh: ['金刚雷霆', '累计击败 200,000 只妖怪。'],
  },
  { id: 'hk.runs100', points: 50, en: ['A Hundred Incense Sticks', 'Finish 100 runs.'], zh: ['百炷清香', '完成 100 局。'] },
  { id: 'hk.monks3', points: 50, en: ['The Whole Temple', 'Have all three monks.'], zh: ['满寺僧众', '拥有全部三位和尚。'] },
  { id: 'hk.streak7', points: 25, en: ['Lamp Never Out', 'Play the daily challenge 7 days in a row.'], zh: ['长明灯', '连续 7 天完成每日挑战。'] },
  { id: 'hk.mastered1', points: 50, en: ['Relic Master', 'Master a relic.'], zh: ['法器大成', '精通任意一件法器。'] },
];

const apply = process.argv.includes('--apply');

async function detailId() {
  const res = await asc('GET', `/v1/apps/${APP_ID}/gameCenterDetail`);
  return res.data.id;
}

async function boards(detail) {
  const have = new Map((await all(`/v1/gameCenterDetails/${detail}/gameCenterLeaderboards?limit=200`)).map((b) => [b.attributes.vendorIdentifier, b]));
  for (const b of BOARDS) {
    if (have.has(b.id)) {
      console.log(`leaderboard ${b.id}: exists (${have.get(b.id).id})`);
      continue;
    }
    console.log(`leaderboard ${b.id}: ${apply ? 'making' : 'missing'}`);
    if (!apply) continue;
    const made = await asc('POST', '/v1/gameCenterLeaderboards', {
      data: {
        type: 'gameCenterLeaderboards',
        attributes: { referenceName: b.ref, vendorIdentifier: b.id, defaultFormatter: 'INTEGER', submissionType: 'BEST_SCORE', scoreSortType: 'DESC' },
        relationships: { gameCenterDetail: { data: { type: 'gameCenterDetails', id: detail } } },
      },
    });
    for (const [locale, t] of [['en-US', b.en], ['zh-Hans', b.zh]]) {
      await asc('POST', '/v1/gameCenterLeaderboardLocalizations', {
        data: {
          type: 'gameCenterLeaderboardLocalizations',
          attributes: { locale, name: t.name, formatterSuffix: t.many, formatterSuffixSingular: t.one },
          relationships: { gameCenterLeaderboard: { data: { type: 'gameCenterLeaderboards', id: made.data.id } } },
        },
      });
    }
  }
}

async function badge(localization, id) {
  const file = new URL(`${id}.png`, BADGES);
  const bytes = readFileSync(file);
  const made = await asc('POST', '/v1/gameCenterAchievementImages', {
    data: {
      type: 'gameCenterAchievementImages',
      attributes: { fileName: `${id}.png`, fileSize: statSync(file).size },
      relationships: { gameCenterAchievementLocalization: { data: { type: 'gameCenterAchievementLocalizations', id: localization } } },
    },
  });
  await uploadParts(made.data.attributes.uploadOperations, bytes);
  await asc('PATCH', `/v1/gameCenterAchievementImages/${made.data.id}`, {
    data: { type: 'gameCenterAchievementImages', id: made.data.id, attributes: { uploaded: true } },
  });
}

async function achievements(detail) {
  const total = ACHIEVEMENTS.reduce((n, a) => n + a.points, 0);
  if (total > 1000) throw new Error(`achievement points add up to ${total}, over 1000`);
  const have = new Map((await all(`/v1/gameCenterDetails/${detail}/gameCenterAchievements?limit=200`)).map((a) => [a.attributes.vendorIdentifier, a]));
  for (const a of ACHIEVEMENTS) {
    if (have.has(a.id)) {
      console.log(`achievement ${a.id}: exists (${have.get(a.id).id})`);
      continue;
    }
    console.log(`achievement ${a.id}: ${apply ? 'making' : 'missing'} (${a.points} points)`);
    if (!apply) continue;
    const made = await asc('POST', '/v1/gameCenterAchievements', {
      data: {
        type: 'gameCenterAchievements',
        attributes: { referenceName: a.en[0], vendorIdentifier: a.id, points: a.points, showBeforeEarned: true, repeatable: false },
        relationships: { gameCenterDetail: { data: { type: 'gameCenterDetails', id: detail } } },
      },
    });
    for (const [locale, [name, how]] of [['en-US', a.en], ['zh-Hans', a.zh]]) {
      const loc = await asc('POST', '/v1/gameCenterAchievementLocalizations', {
        data: {
          type: 'gameCenterAchievementLocalizations',
          attributes: { locale, name, beforeEarnedDescription: how, afterEarnedDescription: how },
          relationships: { gameCenterAchievement: { data: { type: 'gameCenterAchievements', id: made.data.id } } },
        },
      });
      await badge(loc.data.id, a.id);
    }
  }
  console.log(`${total} of 1000 points`);
}

const detail = await detailId();
await boards(detail);
await achievements(detail);
