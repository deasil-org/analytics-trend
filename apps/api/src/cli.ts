// Whether this module is the script Node was asked to run.
//
// Every CLI here used to test `process.argv[1].endsWith("invites.ts")`, which
// works in development and silently does nothing in production: the container
// runs the compiled `invites.js`, the guard never matches, and the command
// exits zero having done nothing at all. That is the worst shape of failure —
// no error, no output, and an operator concluding the feature is broken.
//
// Matching either extension covers both, and matching the basename rather than
// a suffix stops `/opt/app/my-invites.js` from counting.
export function isEntrypoint(moduleFilename: string): boolean {
    const invoked = process.argv[1];
    if (!invoked) return false;

    const basename = (path: string) => path.split(/[\\/]/).pop() ?? "";
    const withoutExtension = (name: string) => name.replace(/\.(ts|js|mjs|cjs)$/, "");

    return withoutExtension(basename(invoked)) === withoutExtension(basename(moduleFilename));
}
