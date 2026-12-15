// The App Store page's text in every language the game speaks, from art/store/ios/text/<locale>.json
// (docs/store.md "Languages"): the app's name, subtitle and privacy link, the version's description,
// keywords, promotional text and What's New, the In-App Event's card text and the ad-free card's
// name and description. A language the page lacks is added; one it has is brought in step (its name
// is left alone: a renamed app is a decision, not a sync).
//
//   node tools/asc/localize.mjs [versionString] [eventId]           show what would change
//   node tools/asc/localize.mjs 1.1 6847541827 --apply              change it
import { readdirSync, readFileSync } from 'node:fs';
import { all, APP_ID, asc } from './ascApi.mjs';

const TEXT = new URL('../../art/store/ios/text/', import.meta.url);
const SITE = 'https://gamestao.com/';
const PRIVACY = 'https://hk.gamestao.com/privacy';
const AD_FREE = 'com.gamestao.holykicker.adfree';
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const apply = process.argv.includes('--apply');
const [versionString = '1.1', eventId] = args;

const texts = readdirSync(TEXT).filter((f) => f.endsWith('.json')).map((f) => ({
  locale: f.slice(0, -5),
  ...JSON.parse(readFileSync(new URL(f, TEXT), 'utf8')),
}));

/** The attributes of `want` that differ from `have` (all of them when there is nothing yet). */
function changed(have, want) {
  return Object.fromEntries(Object.entries(want).filter(([k, v]) => v !== undefined && have?.[k] !== v));
}

async function sync(label, list, kind, owner, wantOf) {
  // an approved text that was edited stays beside its new draft: the draft is the one to compare
  const have = new Map(list.sort((a, b) => Number(b.attributes.state === 'APPROVED') - Number(a.attributes.state === 'APPROVED'))
    .map((l) => [l.attributes.locale, l]));
  for (const t of texts) {
    const old = have.get(t.locale);
    const want = wantOf(t, old);
    const diff = changed(old?.attributes, want);
    if (!Object.keys(diff).length) continue;
    console.log(`${label} ${t.locale}: ${old ? 'update' : 'add'} ${Object.keys(diff).join(', ')}`);
    if (!apply) continue;
    if (old) await asc('PATCH', `/v1/${kind}/${old.id}`, { data: { type: kind, id: old.id, attributes: diff } });
    else {
      await asc('POST', `/v1/${kind}`, {
        data: { type: kind, attributes: { locale: t.locale, ...diff }, relationships: { [owner.rel]: { data: { type: owner.type, id: owner.id } } } },
      });
    }
  }
}

const version = (await all(`/v1/apps/${APP_ID}/appStoreVersions?filter[versionString]=${versionString}&filter[platform]=IOS`))[0];
if (!version) throw new Error(`no iOS version ${versionString}`);
// the app info being edited (the live one cannot take new languages while an update is prepared)
const infos = await all(`/v1/apps/${APP_ID}/appInfos`);
const info = infos.find((i) => i.attributes.state !== 'READY_FOR_DISTRIBUTION') ?? infos[0];

await sync('app info', await all(`/v1/appInfos/${info.id}/appInfoLocalizations`), 'appInfoLocalizations',
  { rel: 'appInfo', type: 'appInfos', id: info.id }, (t, old) => ({
    name: old ? undefined : t.name,
    subtitle: t.subtitle,
    privacyPolicyUrl: old ? undefined : PRIVACY,
  }));

await sync(`version ${versionString}`, await all(`/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`), 'appStoreVersionLocalizations',
  { rel: 'appStoreVersion', type: 'appStoreVersions', id: version.id }, (t, old) => ({
    description: t.description,
    keywords: t.keywords,
    promotionalText: t.promotionalText,
    whatsNew: t.whatsNew,
    marketingUrl: old?.attributes.marketingUrl ? undefined : SITE,
    supportUrl: old?.attributes.supportUrl ? undefined : SITE,
  }));

if (eventId) {
  await sync(`event ${eventId}`, await all(`/v1/appEvents/${eventId}/localizations`), 'appEventLocalizations',
    { rel: 'appEvent', type: 'appEvents', id: eventId }, (t) => ({
      name: t.event.name,
      shortDescription: t.event.shortDescription,
      longDescription: t.event.longDescription,
    }));
}
for (const iap of await all(`/v1/apps/${APP_ID}/inAppPurchasesV2`)) {
  if (iap.attributes.productId !== AD_FREE) continue;
  await sync(`in-app purchase ${AD_FREE}`, await all(`/v2/inAppPurchases/${iap.id}/inAppPurchaseLocalizations`), 'inAppPurchaseLocalizations',
    { rel: 'inAppPurchaseV2', type: 'inAppPurchases', id: iap.id }, (t) => ({
      name: t.inAppPurchase.name,
      description: t.inAppPurchase.description,
    }));
}
if (!apply) console.log('(dry run: --apply makes the changes)');
