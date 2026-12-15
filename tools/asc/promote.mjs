// Promotes the ad-free card on the App Store page (docs/store.md "Promoted in-app purchase"): its
// promotional image (art/store/ios/iap_adfree_promo.png, `python tools/asc/promo.py`) and the
// promoted purchase itself, shown to everyone. Both go to App Review with the next version, which
// must carry the shell that takes a PurchaseIntent (Store.swift). A run again changes nothing
// that is already in place; a new image replaces the old one only with --image.
//
//   node tools/asc/promote.mjs            show what would change
//   node tools/asc/promote.mjs --apply    change it (--image too: upload the image again)
import { readFileSync } from 'node:fs';
import { all, APP_ID, asc, uploadParts } from './ascApi.mjs';

const AD_FREE = 'com.gamestao.holykicker.adfree';
const IMAGE = new URL('../../art/store/ios/iap_adfree_promo.png', import.meta.url);
const apply = process.argv.includes('--apply');
const again = process.argv.includes('--image');

const iap = (await all(`/v1/apps/${APP_ID}/inAppPurchasesV2`)).find((p) => p.attributes.productId === AD_FREE);
if (!iap) throw new Error(`no in-app purchase ${AD_FREE}`);

const images = await all(`/v2/inAppPurchases/${iap.id}/images`);
for (const im of images) console.log(`image ${im.attributes.fileName}: ${im.attributes.state}`);
if (images.length === 0 || again) {
  console.log(`image: upload ${IMAGE.pathname.split('/').pop()}`);
  if (apply) {
    for (const old of images) await asc('DELETE', `/v1/inAppPurchaseImages/${old.id}`);
    const bytes = readFileSync(IMAGE);
    const made = await asc('POST', '/v1/inAppPurchaseImages', {
      data: {
        type: 'inAppPurchaseImages',
        attributes: { fileName: 'iap_adfree_promo.png', fileSize: bytes.length },
        relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } } },
      },
    });
    await uploadParts(made.data.attributes.uploadOperations, bytes);
    await asc('PATCH', `/v1/inAppPurchaseImages/${made.data.id}`, {
      data: { type: 'inAppPurchaseImages', id: made.data.id, attributes: { uploaded: true } },
    });
  }
}

const promoted = (await all(`/v1/apps/${APP_ID}/promotedPurchases?include=inAppPurchaseV2`)).find((p) =>
  p.relationships?.inAppPurchaseV2?.data?.id === iap.id
);
if (promoted) {
  const { enabled, visibleForAllUsers, state } = promoted.attributes;
  console.log(`promoted: ${state}, enabled ${enabled}, for everyone ${visibleForAllUsers}`);
  if ((!enabled || !visibleForAllUsers) && apply) {
    await asc('PATCH', `/v1/promotedPurchases/${promoted.id}`, {
      data: { type: 'promotedPurchases', id: promoted.id, attributes: { enabled: true, visibleForAllUsers: true } },
    });
  }
} else {
  console.log('promoted: add, shown to everyone');
  if (apply) {
    await asc('POST', '/v1/promotedPurchases', {
      data: {
        type: 'promotedPurchases',
        attributes: { enabled: true, visibleForAllUsers: true },
        relationships: {
          app: { data: { type: 'apps', id: APP_ID } },
          inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } },
        },
      },
    });
  }
}
if (!apply) console.log('(dry run: --apply makes the changes)');
