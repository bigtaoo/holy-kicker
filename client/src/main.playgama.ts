import { boot } from './boot';
import { DEFAULT_SCENE } from './game/scene';
import { PlaygamaPlatform } from './platform/playgama/PlaygamaPlatform';

// Playgama entry (vite.playgama.config.js swaps it in and adds the Bridge script). Bridge is
// awaited (bounded at 5 s) before boot, because the save is read through its storage.
// Each boot step goes to Playgama's telemetry as it is reached, and a failed boot names its last one.
async function start() {
  const platform = await PlaygamaPlatform.create();
  await boot(platform, DEFAULT_SCENE, { stage: (stage) => platform.bootStep(stage) }).catch((err: unknown) => {
    platform.bootFailed();
    throw err;
  });
}

start().catch((err) => {
  console.error(err);
  document.body.textContent = `Boot failed: ${String(err)}`;
});
