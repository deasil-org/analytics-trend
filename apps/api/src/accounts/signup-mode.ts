import { isHosted } from "../edition.ts";

// Whether anyone may sign up, or only someone holding an invite code. Read on
// every request, so a test and an operator's restart both take effect at once.
// Anything but "open" means invite: a self-hosted install stays closed until
// its operator decides otherwise.
export type SignupMode = "open" | "invite";

export function signupMode(env: NodeJS.ProcessEnv = process.env): SignupMode {
    return env.SIGNUP?.trim().toLowerCase() === "open" ? "open" : "invite";
}

// Who may sign up here. On analyticstrend.com, SIGNUP decides between open and
// invite. A self-hosted copy ignores SIGNUP: while it has no login at all, only
// the holder of the setup code its server printed (invites.ts) may sign up, and
// becomes its operator; once it has one, signup is closed, and people join
// through an account's invitation.
export type SignupGate = "open" | "invite" | "setup" | "closed";

export async function signupGate(
    loginExists: () => Promise<boolean>,
    env: NodeJS.ProcessEnv = process.env,
): Promise<SignupGate> {
    if (isHosted(env)) return signupMode(env);
    return (await loginExists()) ? "closed" : "setup";
}
