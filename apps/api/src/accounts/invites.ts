import { isEntrypoint } from "../cli.ts";
import { randomInt } from "node:crypto";
import { prisma } from "../db.ts";
import { isHosted } from "../edition.ts";

// Crockford-ish: no O or 0, no I, 1 or L. These codes are read off a screen
// and typed into a form by hand, and every ambiguous glyph is a support email.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const GROUP_LENGTH = 4;

function group(): string {
    let out = "";
    for (let index = 0; index < GROUP_LENGTH; index += 1) {
        out += ALPHABET[randomInt(ALPHABET.length)];
    }
    return out;
}

export function generateInviteCode(): string {
    return `${group()}-${group()}`;
}

// The code a fresh self-hosted copy's first login signs up with, which makes
// it the operator. An invite code of its own kind, told apart by its prefix:
// an operator's ordinary codes never open a self-hosted copy.
export const SETUP_PREFIX = "SETUP-";

export function isSetupCode(code: string): boolean {
    return code.startsWith(SETUP_PREFIX);
}

// The setup code to print, while a self-hosted copy has no login: the one not
// yet used, or a new one. Null on analyticstrend.com, or once a login exists.
export async function ensureSetupCode(
    loginExists: () => Promise<boolean>,
    env: NodeJS.ProcessEnv = process.env,
): Promise<string | null> {
    if (isHosted(env) || (await loginExists())) return null;
    const unused = await prisma.inviteCode.findFirst({
        where: { code: { startsWith: SETUP_PREFIX }, usedBy: null },
        select: { code: true },
    });
    if (unused) return unused.code;
    const code = `${SETUP_PREFIX}${generateInviteCode()}`;
    await prisma.inviteCode.create({ data: { code } });
    return code;
}

// The line the server logs while a fresh copy waits for its first login.
export function setupCodeMessage(appUrl: string, code: string): string {
    return `No login yet. Sign up at ${new URL("/signup", appUrl).href} with the setup code ${code}.`;
}

// Whether anyone has a login here.
export async function anyLogin(): Promise<boolean> {
    return (await prisma.user.findFirst({ select: { id: true } })) !== null;
}

export async function createInviteCodes(count: number): Promise<string[]> {
    if (!Number.isInteger(count) || count < 1) {
        throw new Error(`count must be a positive integer, received ${count}`);
    }

    const codes = Array.from({ length: count }, () => generateInviteCode());
    await prisma.inviteCode.createMany({ data: codes.map((code) => ({ code })) });
    return codes;
}

export async function redeemInviteCode(code: string, userId: string): Promise<boolean> {
    // A conditional update rather than a read-then-write. Putting `usedBy: null`
    // in the where clause makes the database decide the winner when two people
    // redeem the same forwarded code at once: the loser's update matches zero
    // rows and says so, instead of overwriting the first redemption.
    const result = await prisma.inviteCode.updateMany({
        where: { code, usedBy: null },
        data: { usedBy: userId, usedAt: new Date() },
    });

    return result.count === 1;
}

export async function listInviteCodes(): Promise<
    { code: string; usedBy: string | null; usedAt: Date | null }[]
> {
    return prisma.inviteCode.findMany({
        select: { code: true, usedBy: true, usedAt: true },
        orderBy: { createdAt: "desc" },
    });
}

// CLI entrypoint: pnpm --filter api invite <count>
//                 pnpm --filter api invite list
//
// Signup outside the hosted service is gated by codes, and this is how an
// operator mints them.
if (isEntrypoint(import.meta.filename)) {
    const [, , command = "1"] = process.argv;

    if (command === "list") {
        const rows = await listInviteCodes();
        if (rows.length === 0) console.log("No invite codes yet.");
        for (const row of rows) {
            console.log(`${row.code}  ${row.usedBy ? `used by ${row.usedBy}` : "unused"}`);
        }
    } else {
        const count = Number(command);
        if (!Number.isInteger(count) || count < 1) {
            console.error("Usage: pnpm --filter api invite <count|list>");
            process.exit(1);
        }
        for (const code of await createInviteCodes(count)) console.log(code);
    }

    await prisma.$disconnect();
}
