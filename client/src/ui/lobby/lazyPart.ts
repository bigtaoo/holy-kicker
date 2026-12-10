// A module the first screen does not need, loaded on first use or once the screen is up: get() is
// null until it is there, ready() starts the load (or joins the one under way). A failed load is
// forgotten, so the next ready() tries again (a stale page's 404 is handled by the chunk reload,
// docs/release.md "Web and server").

export class LazyPart<M> {
  private mod: M | null = null;
  private loading: Promise<M> | null = null;

  constructor(private readonly load: () => Promise<M>) {}

  /** The module, or null while it has not loaded. */
  get(): M | null {
    return this.mod;
  }

  /** Loads the module once; resolves with it. */
  ready(): Promise<M> {
    return (this.loading ??= this.load().then(
      (m) => (this.mod = m),
      (e: unknown) => {
        this.loading = null;
        throw e;
      },
    ));
  }

  /** The module now, or null after starting its load and calling `then` once it is there. */
  now(then: () => void): M | null {
    if (this.mod) return this.mod;
    this.ready().then(then, () => {});
    return null;
  }
}
