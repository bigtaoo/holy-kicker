// Whether a build script was started from the command line rather than imported (by a test or
// another script). Node resolves links in its own module URL but not in argv[1], so comparing the
// two as strings is false when the checkout is reached through a junction or symlink: the script
// would do nothing and exit 0, and a check gate would pass without checking. Compare real paths.
//   if (isMain(import.meta.url)) { ... }
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const real = (p) => {
  try {
    return realpathSync.native(p);
  } catch {
    return resolve(p);
  }
};

/** True when the module at `moduleUrl` (pass `import.meta.url`) is the script node was started with. */
export function isMain(moduleUrl, argv1 = process.argv[1]) {
  return !!argv1 && real(argv1) === real(fileURLToPath(moduleUrl));
}
