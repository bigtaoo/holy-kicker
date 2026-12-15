// Holy Kicker's Game Center leaderboards and achievements in App Store Connect (docs/store.md
// "Game Center"): made with the achievements' badges (tools/asc/badges.py), their texts in every
// language of the store page, from the `gameCenter` part of art/store/ios/text/<locale>.json. A run
// again adds what is missing and brings changed texts in step. The ids are the ones the game sends
// (client/src/platform/ios/gameServices.ts). They go live with the next app version that lists them
// under its Game Center section, after App Review.
//
//   node tools/asc/gameCenter.mjs           show what exists and what would change
//   node tools/asc/gameCenter.mjs --apply   make the changes
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { all, APP_ID, asc, uploadParts } from './ascApi.mjs';

const BADGES = new URL('../../art/store/ios/gamecenter/', import.meta.url);
const TEXT = new URL('../../art/store/ios/text/', import.meta.url);

const BOARDS = [{ id: 'hk.stars', ref: 'Stars' }, { id: 'hk.arena', ref: 'Arena waves' }, { id: 'hk.kills', ref: 'Enemies defeated' }];

// points: 1000 at most in all, 100 at most each
const ACHIEVEMENTS = [
  { id: 'hk.clear1', points: 10 },
  { id: 'hk.clear5', points: 50 },
  { id: 'hk.clear10', points: 100 },
  { id: 'hk.clear20', points: 100 },
  { id: 'hk.hard1', points: 50 },
  { id: 'hk.hard10', points: 100 },
  { id: 'hk.kills10k', points: 25 },
  { id: 'hk.kills200k', points: 100 },
  { id: 'hk.runs100', points: 50 },
  { id: 'hk.monks3', points: 50 },
  { id: 'hk.streak7', points: 25 },
  { id: 'hk.mastered1', points: 50 },
];

const apply = process.argv.includes('--apply');

/** Every locale's Game Center texts, en-US first (it names the items). */
const texts = readdirSync(TEXT).filter((f) => f.endsWith('.json')).map((f) => ({
  locale: f.slice(0, -5),
  ...JSON.parse(readFileSync(new URL(f, TEXT), 'utf8')).gameCenter,
})).sort((a, b) => Number(b.locale === 'en-US') - Number(a.locale === 'en-US'));
const english = texts[0];

/** The attributes of `want` that differ from `have`. */
function changed(have, want) {
  return Object.fromEntries(Object.entries(want).filter(([k, v]) => have?.[k] !== v));
}

/**
 * Adds the locales `item` lacks and patches the ones whose text changed. `wantOf` gives a locale's
 * attributes, `made` runs after a localization is added (an achievement's badge).
 */
async function syncLocales(label, kind, rel, item, wantOf, made) {
  const have = new Map((await all(`/v1/${rel.list}/${item}/localizations?limit=50`)).map((l) => [l.attributes.locale, l]));
  for (const t of texts) {
    const want = wantOf(t);
    const old = have.get(t.locale);
    const diff = changed(old?.attributes, want);
    if (!Object.keys(diff).length) continue;
    console.log(`  ${label} ${t.locale}: ${old ? 'update' : 'add'} ${Object.keys(diff).join(', ')}`);
    if (!apply) continue;
    if (old) await asc('PATCH', `/v1/${kind}/${old.id}`, { data: { type: kind, id: old.id, attributes: diff } });
    else {
      const loc = await asc('POST', `/v1/${kind}`, {
        data: { type: kind, attributes: { locale: t.locale, ...want }, relationships: { [rel.name]: { data: { type: rel.list, id: item } } } },
      });
      await made?.(loc.data.id);
    }
  }
}

async function detailId() {
  const res = await asc('GET', `/v1/apps/${APP_ID}/gameCenterDetail`);
  return res.data.id;
}

async function boards(detail) {
  const have = new Map((await all(`/v1/gameCenterDetails/${detail}/gameCenterLeaderboards?limit=200`)).map((b) => [b.attributes.vendorIdentifier, b]));
  for (const b of BOARDS) {
    let id = have.get(b.id)?.id;
    console.log(`leaderboard ${b.id}: ${id ? `exists (${id})` : apply ? 'making' : 'missing'}`);
    if (!id && !apply) continue;
    if (!id) {
      const made = await asc('POST', '/v1/gameCenterLeaderboards', {
        data: {
          type: 'gameCenterLeaderboards',
          attributes: { referenceName: b.ref, vendorIdentifier: b.id, defaultFormatter: 'INTEGER', submissionType: 'BEST_SCORE', scoreSortType: 'DESC' },
          relationships: { gameCenterDetail: { data: { type: 'gameCenterDetails', id: detail } } },
        },
      });
      id = made.data.id;
    }
    await syncLocales(b.id, 'gameCenterLeaderboardLocalizations', { list: 'gameCenterLeaderboards', name: 'gameCenterLeaderboard' }, id, (t) => {
      const l = t.leaderboards[b.id];
      return { name: l.name, formatterSuffix: l.many, formatterSuffixSingular: l.one };
    });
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
    let id = have.get(a.id)?.id;
    console.log(`achievement ${a.id}: ${id ? `exists (${id})` : apply ? 'making' : 'missing'} (${a.points} points)`);
    if (!id && !apply) continue;
    if (!id) {
      const made = await asc('POST', '/v1/gameCenterAchievements', {
        data: {
          type: 'gameCenterAchievements',
          attributes: { referenceName: english.achievements[a.id].name, vendorIdentifier: a.id, points: a.points, showBeforeEarned: true, repeatable: false },
          relationships: { gameCenterDetail: { data: { type: 'gameCenterDetails', id: detail } } },
        },
      });
      id = made.data.id;
    }
    await syncLocales(a.id, 'gameCenterAchievementLocalizations', { list: 'gameCenterAchievements', name: 'gameCenterAchievement' }, id, (t) => {
      const l = t.achievements[a.id];
      return { name: l.name, beforeEarnedDescription: l.description, afterEarnedDescription: l.description };
    }, (loc) => badge(loc, a.id));
  }
  console.log(`${total} of 1000 points`);
}

const detail = await detailId();
await boards(detail);
await achievements(detail);
if (!apply) console.log('(dry run: --apply makes the changes)');
