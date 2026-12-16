// Browser globals Pixi's modules read as they load; first, before anything imports Pixi.
import './platform/wechat/wxGlobals';
// WeChat forbids eval / new Function. This swaps Pixi's generated shader/uniform code for
// eval-free versions, so it must load before the renderer is constructed.
import 'pixi.js/unsafe-eval';
import { boot } from './boot';
import { DEFAULT_SCENE } from './game/scene';
import { WeChatPlatform } from './platform/wechat/WeChatPlatform';
import { watchBoot } from './platform/wechat/bootReport';
import { installWeChatShare } from './platform/wechat/weChatShare';

// WeChat mini-game entry, required by client/wechat/game.js.
// Pixi's format detection calls document.createElement('video'); a mini-game has no
// document, so detection is skipped (Assets.init must run before the first load).
const platform = new WeChatPlatform();
// debug builds (build:wechat:debug) leave a boot report on disk; release builds skip it
const report = import.meta.env.MODE === 'development' ? watchBoot() : null;
boot(platform, DEFAULT_SCENE, { skipDetections: true })
  .then(({ app, shell }) => {
    // the menu stays grey until the shell is up to record the share
    installWeChatShare((to) => shell.shared(to));
    report?.booted(app, platform.safeInsets());
  })
  .catch((err) => {
    console.error('[holy-kicker] boot failed', err);
    report?.failed(err);
  });
