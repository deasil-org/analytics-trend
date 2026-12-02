import { isHosted } from "./edition.ts";

// What would make starting this server a mistake, each as a line for the
// operator's log. Checked before the app is built (index.ts), so a bad
// configuration stops the start instead of running half-right.
//
// Two mistakes cost the most. analyticstrend.com started without
// EDITION=hosted would stop charging and stop its lifecycle, silently; and a
// self-hosted copy without its own address, sender and name would link to us
// and send mail as us. Both are refused.

export const SELF_HOSTING_TERMS_URL = "https://analyticstrend.com/self-hosting-terms";

function isOurHost(hostname: string): boolean {
    return hostname === "analyticstrend.com" || hostname.endsWith(".analyticstrend.com");
}

function httpUrl(value: string | undefined): URL | null {
    if (!value?.trim()) return null;
    try {
        const url = new URL(value.trim());
        return url.protocol === "https:" || url.protocol === "http:" ? url : null;
    } catch {
        return null;
    }
}

// The keys .env.example ships with are public, so a session sealed with one
// can be forged by anyone, as anyone. In production a key that is one
// character repeated (the examples are) stops the start, in both editions.
// A missing key is refused where it is read (accounts/auth.ts, two-factor/crypto.ts).
function exampleKeyProblems(env: NodeJS.ProcessEnv): string[] {
    if (env.NODE_ENV !== "production") return [];
    return (["SESSION_SECRET", "TWO_FACTOR_KEY"] as const)
        .filter((name) => /^(.)\1*$/.test(env[name]?.trim() ?? ""))
        .map(
            (name) =>
                `${name} is the example value, which anyone can read. Generate your own with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
        );
}

export function startupProblems(env: NodeJS.ProcessEnv): string[] {
    const keys = exampleKeyProblems(env);
    if (keys.length > 0) return keys;
    if (isHosted(env)) return [];

    const appUrl = httpUrl(env.APP_URL);
    if (appUrl && isOurHost(appUrl.hostname)) {
        return [
            `APP_URL is ${appUrl.origin}, but EDITION=hosted is not set. analyticstrend.com must run with EDITION=hosted.`,
        ];
    }

    const problems: string[] = [];
    if (!env.APP_URL?.trim())
        problems.push(
            "APP_URL is not set. Set it to the address people open this copy at, such as https://analytics.example.org.",
        );
    else if (!appUrl)
        problems.push(`APP_URL is "${env.APP_URL}", which is not an http or https address.`);

    const mailFrom = env.MAIL_FROM?.trim();
    if (!mailFrom)
        problems.push(
            'MAIL_FROM is not set. Set it to the sender of this copy\'s emails, such as "Analytics <no-reply@example.org>".',
        );
    else if (/@analyticstrend\.com\b/i.test(mailFrom))
        problems.push("MAIL_FROM sends as analyticstrend.com. Set it to an address of your own.");

    // Linked from signup: a web address, or nothing.
    for (const name of ["TERMS_URL", "PRIVACY_URL"] as const) {
        if (env[name]?.trim() && !httpUrl(env[name]))
            problems.push(`${name} is "${env[name]}", which is not an http or https address.`);
    }

    if (!env.ORGANISATION_NAME?.trim())
        problems.push(
            "ORGANISATION_NAME is not set. Set it to the name of the organisation that runs this copy.",
        );

    if (env.ACCEPT_TERMS?.trim().toLowerCase() !== "yes") {
        problems.push(
            `Read the self-hosting terms at ${SELF_HOSTING_TERMS_URL}, then set ACCEPT_TERMS=yes to accept them.`,
        );
    }
    return problems;
}
