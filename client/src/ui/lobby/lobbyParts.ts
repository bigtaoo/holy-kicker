import { LazyPart } from './lazyPart';

/** The lobby's later parts (lobbyKit.ts): null until fetched; the lobby starts the fetch as it comes up. */
export const LOBBY_KIT = new LazyPart(() => import('./lobbyKit'));

/** What lobbyKit.ts exports. */
export type LobbyKit = typeof import('./lobbyKit');
