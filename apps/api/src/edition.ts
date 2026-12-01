// Which AnalyticsTrend this server is. analyticstrend.com sets EDITION=hosted;
// every other copy is self-hosted, whether it says so or says nothing, so a
// copy that forgets the setting never charges, never applies a plan and never
// deletes anyone's data. Read on every call, as signupMode() is, so a test or
// a restart takes effect at once. Nothing else reads EDITION or DEMO.

export type Edition = "hosted" | "self-hosted";

export function editionOf(env: NodeJS.ProcessEnv = process.env): Edition {
    return env.EDITION?.trim().toLowerCase() === "hosted" ? "hosted" : "self-hosted";
}

export function isHosted(env: NodeJS.ProcessEnv = process.env): boolean {
    return editionOf(env) === "hosted";
}

// The public demo, in either edition: on only when DEMO=on. Off, it serves
// nothing and makes no data.
export function demoOn(env: NodeJS.ProcessEnv = process.env): boolean {
    return env.DEMO?.trim().toLowerCase() === "on";
}
