// Uploads one language's six App Store screenshots (docs/store.md "Screenshots", taken by
// `node tools/store_shots.mjs monk <lang>`) to version <v>'s page in the store locales of that
// language, as the 6.1"/6.3" iPhone set; with --preview <mp4> that video goes up as the locale's
// App Preview too (a page with screenshots of its own does not fall back to English's video). A
// locale that already has a set is left alone unless --replace is given.
//
//   node tools/asc/screenshots.mjs 1.1 de fr ja          show what would change
//   node tools/asc/screenshots.mjs 1.1 de --apply [--replace] [--preview art/store/video/x.mp4]
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, APP_ID, asc, uploadParts } from './ascApi.mjs';

// the store locales each game language fills (docs/store.md "Languages")
const LOCALES = {
  en: ['en-US'],
  zh: ['zh-Hans'],
  de: ['de-DE'],
  fr: ['fr-FR'],
  es: ['es-ES', 'es-MX'],
  it: ['it'],
  pt: ['pt-BR'],
  pl: ['pl'],
  ru: ['ru'],
  ja: ['ja'],
  ko: ['ko'],
  vi: ['vi'],
  tr: ['tr'],
  th: ['th'],
  id: ['id'],
};
const SHOTS = ['1_horde', '2_kick', '3_cards', '4_boss', '5_ch3', '6_lobby'];
const DIR = new URL('../../art/store/ios/', import.meta.url);

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const replace = args.includes('--replace');
const pi = args.indexOf('--preview');
const preview = pi >= 0 ? args[pi + 1] : null;
const [version, ...rest] = args.filter((a, i) => !a.startsWith('--') && (pi < 0 || i !== pi + 1));
const langs = rest.filter((l) => LOCALES[l]);
if (!version || langs.length === 0) throw new Error('usage: node tools/asc/screenshots.mjs <version> <lang…> [--apply] [--replace] [--preview mp4]');

async function upload(type, parent, file, extra = {}) {
  const bytes = readFileSync(file);
  const made = await asc('POST', `/v1/${type}`, {
    data: {
      type,
      attributes: { fileName: basename(file), fileSize: bytes.length, ...extra },
      relationships: parent,
    },
  });
  await uploadParts(made.data.attributes.uploadOperations, bytes);
  await asc('PATCH', `/v1/${type}/${made.data.id}`, {
    data: { type, id: made.data.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(bytes).digest('hex') } },
  });
}

const v = (await all(`/v1/apps/${APP_ID}/appStoreVersions?filter[versionString]=${version}&filter[platform]=IOS`))[0];
if (!v) throw new Error(`no version ${version}`);
const locs = await all(`/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);

for (const lang of langs) {
  const files = SHOTS.map((s) => fileURLToPath(new URL(`${lang}_${s}.png`, DIR)));
  for (const f of files) readFileSync(f); // every shot is there before anything changes
  for (const locale of LOCALES[lang]) {
    const loc = locs.find((l) => l.attributes.locale === locale);
    if (!loc) {
      console.log(`${locale}: not on the page`);
      continue;
    }
    const sets = await all(`/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets`);
    const old = sets.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_61');
    if (old && !replace) {
      console.log(`${locale}: has its screenshots (--replace to take them again)`);
    } else {
      console.log(`${locale}: ${old ? 'replace' : 'add'} ${SHOTS.length} screenshots from ${lang}_*`);
      if (apply) {
        if (old) await asc('DELETE', `/v1/appScreenshotSets/${old.id}`);
        const set = await asc('POST', '/v1/appScreenshotSets', {
          data: {
            type: 'appScreenshotSets',
            attributes: { screenshotDisplayType: 'APP_IPHONE_61' },
            relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } },
          },
        });
        // one after another: the set keeps them in the order they came
        for (const f of files) {
          await upload('appScreenshots', { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.data.id } } }, f);
        }
      }
    }
    if (!preview) continue;
    const psets = await all(`/v1/appStoreVersionLocalizations/${loc.id}/appPreviewSets`);
    const pold = psets.find((s) => s.attributes.previewType === 'IPHONE_61');
    if (pold && !replace) continue;
    console.log(`${locale}: ${pold ? 'replace' : 'add'} the preview ${basename(preview)}`);
    if (!apply) continue;
    if (pold) await asc('DELETE', `/v1/appPreviewSets/${pold.id}`);
    const pset = await asc('POST', '/v1/appPreviewSets', {
      data: {
        type: 'appPreviewSets',
        attributes: { previewType: 'IPHONE_61' },
        relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } },
      },
    });
    await upload('appPreviews', { appPreviewSet: { data: { type: 'appPreviewSets', id: pset.data.id } } }, preview, { mimeType: 'video/mp4' });
  }
}
if (!apply) console.log('(dry run: --apply makes the changes)');
