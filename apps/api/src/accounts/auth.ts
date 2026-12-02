import bcrypt from "bcryptjs";

// 12 rounds is a deliberate latency choice: roughly a quarter-second per login
// on a small droplet, which a person does not notice and a password-guessing
// attacker pays on every single attempt.
//
// Except under Vitest, which sets NODE_ENV=test: the suite hashes and checks
// passwords hundreds of times across parallel workers, and at 12 rounds that
// CPU alone pushed tests past their timeout. The cost lives in each hash, so
// a test-made hash still verifies the same way. Keyed on NODE_ENV rather than
// its own variable, so there is no setting a deployment could weaken by
// mistake.
const SALT_ROUNDS = process.env.NODE_ENV === "test" ? 4 : 12;

// Long enough to be worth bcrypt's cost, short enough not to push people into
// writing it on a sticky note. No composition rules: they push people towards
// "Password1!" and buy nothing a length floor does not. Shared by signup and
// password reset, so the two can never disagree about what a valid password is.
export const MIN_PASSWORD_LENGTH = 12;

export async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
}

// Compared against when no login has the email, so an unknown email takes as
// long to refuse as a wrong password: the timing tells nothing either.
const NO_LOGIN_HASH = bcrypt.hashSync("no login has this email", SALT_ROUNDS);

/** Whether the password is the login's; false, after the same work, when there is no login. */
export async function verifyLoginPassword(
    password: string,
    login: { passwordHash: string } | null,
): Promise<boolean> {
    const matches = await bcrypt.compare(password, login?.passwordHash ?? NO_LOGIN_HASH);
    return login !== null && matches;
}

// The session cookie's encryption key for @fastify/secure-session, read as a
// 64-character hex string (32 bytes) from SESSION_SECRET rather than through
// the package's own file-based genkey CLI. Every other secret in this project
// is an environment variable, and a key that lives in a file is a key that
// gets left out of a deployment.
//
// Generate one with:
//   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
export function getSessionKey(): Buffer {
    const secret = process.env.SESSION_SECRET;
    if (!secret) {
        throw new Error(
            "SESSION_SECRET is not set. Generate one with: " +
                `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
        );
    }

    const key = Buffer.from(secret, "hex");
    if (key.length !== 32) {
        throw new Error(
            `SESSION_SECRET must decode to exactly 32 bytes (64 hex characters); got ${key.length} bytes.`,
        );
    }

    return key;
}
