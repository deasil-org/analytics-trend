import { createHmac, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { coverageStart, isoDay, type Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { BOM, csvLine } from "./csv.ts";

// The raw events, as a CSV an Admin downloads, kept to
// promise 1.13. The last 90 days at most, because that is all that is kept.
// Each visitor's identifier is replaced by a token under a key drawn for this
// export alone and never stored: within one file a visitor's events share a
// token; across two files nothing matches, and nothing matches the identifier
// in the visitor's own browser.

const BATCH = 5_000;
const DAY_MS = 86_400_000;
const HEADER = [
    "time",
    "event",
    "visitor",
    "client",
    "client_version",
    "app_version",
    "country",
    "properties",
];

type Row = {
    id: bigint;
    ts: Date;
    name: string;
    anonymousId: string;
    client: string;
    clientVersion: string;
    appVersion: string | null;
    country: string | null;
    props: unknown;
};

export type EventsExport = { rows: number; from: string; to: string };

export async function exportEvents(
    projectId: string,
    scope: Scope,
    now: Date,
    write: (chunk: string) => Promise<void>,
): Promise<EventsExport> {
    const earliest = coverageStart(now);
    const from = scope.from > earliest ? scope.from : earliest;
    const end = new Date(scope.to.getTime() + DAY_MS);
    const key = randomBytes(32);
    const token = (id: string) => createHmac("sha256", key).update(id).digest("hex").slice(0, 16);

    const span = { from: isoDay(from), to: isoDay(scope.to) };
    await write(
        `${BOM}# Raw events from ${span.from} to ${span.to}, UTC. Visitor tokens match within this file only.\r\n${csvLine(HEADER)}\r\n`,
    );
    if (from >= end) return { rows: 0, ...span };

    // A keyset on (time, id), so rows come in time order and none repeat or go
    // missing where two events share a time across a batch's edge.
    let after: { ts: Date; id: bigint } | null = null;
    let rows = 0;
    for (;;) {
        const cursor: Prisma.Sql = after
            ? Prisma.sql`AND (e."ts", e."id") > (${after.ts}, ${after.id})`
            : Prisma.empty;
        const batch: Row[] = await prisma.$queryRaw<Row[]>(Prisma.sql`
      SELECT e."id", e."ts", e."name", e."anonymousId", e."client", e."clientVersion", e."appVersion", e."country", e."props"
      FROM "Event" e
      WHERE e."projectId" = ${projectId} AND e."ts" >= ${from} AND e."ts" < ${end} ${cursor}
      ORDER BY e."ts", e."id"
      LIMIT ${BATCH}
    `);
        if (batch.length === 0) break;
        await write(
            batch
                .map((row) =>
                    csvLine([
                        row.ts.toISOString(),
                        row.name,
                        token(row.anonymousId),
                        row.client,
                        row.clientVersion,
                        row.appVersion,
                        row.country,
                        JSON.stringify(row.props ?? {}),
                    ]),
                )
                .join("\r\n") + "\r\n",
        );
        rows += batch.length;
        const last = batch[batch.length - 1]!;
        after = { ts: last.ts, id: last.id };
        if (batch.length < BATCH) break;
    }
    return { rows, ...span };
}
