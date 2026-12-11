// The engine's ENGINE_VERSION, stamped in at build time (build/buildId.mjs `__HK_ENGINE__`): the
// lobby names its engine to the server (the kill switch, challenges, the weekly board) without
// importing @hk/engine, whose simulation waits in the run's chunk (ui/shell/run/runKit.ts) and so
// stays off the first screen (build/firstLoad.mjs). engineVersion.test.ts keeps the two equal.
export const ENGINE_VERSION: number = __HK_ENGINE__;
