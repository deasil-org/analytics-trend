import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../db.ts";

// A website visitor counted with nothing stored on their device is known for
// one day only: their ID is a hash of the day's secret, the project, the IP
// address and the User-Agent. The secret is deleted once its day is over, so
// nobody, us included, can link a past day's visitors to anyone, and the IP
// and User-Agent are never written anywhere but into the hash. Privacy
// promises 1.2 to 1.4.

export const DAY_VISITOR_PREFIX = "d_";

export function dayVisitorId(input: {
    secret: Buffer;
    projectId: string;
    ip: string;
    userAgent: string;
}): string {
    const digest = createHash("sha256")
        .update(input.secret)
        // The separator keeps one field from running into the next.
        .update("\0")
        .update(input.projectId)
        .update("\0")
        .update(input.ip)
        .update("\0")
        .update(input.userAgent)
        .digest("base64url");
    return DAY_VISITOR_PREFIX + digest.slice(0, 22);
}

function utcDay(now: Date): Date {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// The secret never changes within its day, so this process keeps the one it
// last used rather than asking the database on every batch. Only one day is
// ever held: the next day's first batch replaces it.
let cached: { day: number; secret: Buffer } | null = null;

/**
 * Today's secret (UTC): created by the first batch of the day, and the same
 * for every instance of the API, which all read the one row. Every earlier
 * day's secret is deleted in the same call.
 */
export async function daySecret(now: Date): Promise<Buffer> {
    const day = utcDay(now);
    if (cached?.day === day.getTime()) return cached.secret;

    // INSERT ... ON CONFLICT rather than an upsert, which can read, find
    // nothing, and then fail to insert when another batch got there first.
    const [, , rows] = await prisma.$transaction([
        prisma.$executeRaw`INSERT INTO "DaySecret" ("day", "secret")
            VALUES (${day}::date, ${randomBytes(32)})
            ON CONFLICT ("day") DO NOTHING`,
        prisma.$executeRaw`DELETE FROM "DaySecret" WHERE "day" < ${day}::date`,
        prisma.$queryRaw<{ secret: Uint8Array }[]>`SELECT "secret" FROM "DaySecret"
            WHERE "day" = ${day}::date`,
    ]);
    const secret = Buffer.from(rows[0]!.secret);
    cached = { day: day.getTime(), secret };
    return secret;
}
