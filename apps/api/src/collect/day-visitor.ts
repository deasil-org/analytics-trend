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

// Stands in for the ID a web batch without one doesn't carry, only while the
// installed event-schema still requires one. Never stored: webVisitor turns
// it into the day's hash.
export const DAY_VISITOR_PENDING = "d_pending";

/** A web batch's body with DAY_VISITOR_PENDING where it carries no ID. */
export function withPendingId(body: unknown): unknown {
    if (typeof body !== "object" || body === null || Array.isArray(body)) return body;
    const fields = body as Record<string, unknown>;
    if (fields.client !== "web") return body;
    if (
        fields.anonymousId !== undefined &&
        fields.anonymousId !== null &&
        fields.anonymousId !== ""
    )
        return body;
    return { ...fields, anonymousId: DAY_VISITOR_PENDING };
}

const SEEN_INTERVAL_MS = 60_000;

// Notes that the snippet and the setting disagree, for the install check. A
// conditional update, so a busy project costs one write a minute at most.
async function noteSeen(
    projectId: string,
    field: "storedIdSeenAt" | "missingIdSeenAt",
    now: Date,
): Promise<void> {
    await prisma.project.updateMany({
        where: {
            id: projectId,
            OR: [
                { [field]: null },
                { [field]: { lte: new Date(now.getTime() - SEEN_INTERVAL_MS) } },
            ],
        },
        data: { [field]: now },
    });
}

/**
 * The ID a web batch is counted under. The batch's own ID is kept only when
 * the project has storage on and the batch carries one; otherwise it is the
 * day's hash, and the visitor is known for this day only. The address and
 * User-Agent go into the hash and nowhere else.
 */
export async function webVisitor(input: {
    project: { id: string; storage: boolean };
    anonymousId: string;
    ip: string | undefined;
    userAgent: string | undefined;
    now: Date;
}): Promise<{ anonymousId: string; dayOnly: boolean }> {
    const { project, now } = input;
    const carriesId = input.anonymousId !== DAY_VISITOR_PENDING;
    // Both noted whatever the setting: the install check compares them with it,
    // and a site that asks for consent sends both kinds.
    await noteSeen(project.id, carriesId ? "storedIdSeenAt" : "missingIdSeenAt", now);
    if (project.storage && carriesId) return { anonymousId: input.anonymousId, dayOnly: false };
    return {
        anonymousId: dayVisitorId({
            secret: await daySecret(now),
            projectId: project.id,
            ip: input.ip ?? "",
            userAgent: input.userAgent ?? "",
        }),
        dayOnly: true,
    };
}
