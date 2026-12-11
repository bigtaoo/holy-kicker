// The client's meta rules the server reuses (owned.ts) read their save's type, which reaches the
// client's build-time constants; the server's own code never reads one (client/src/vite-env.d.ts).
declare const __HK_THEME__: string;
declare const __HK_ENGINE__: number;
