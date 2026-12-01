import { Prisma } from "@prisma/client";
import type { Bucket } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import type { GoalRule } from "../goals/rule.ts";
import type { ImportedSpan } from "./spans.ts";

// A goal's imported figures: an event goal without a
// property counts the imported event's totals; a page goal counts the
// imported views (completions) and daily visitors (converting visitor-days)
// of its page, or of every page under it. A property goal or a screen goal
// has nothing imported to match; revenue is never imported.

export type GoalTotals = { completions: number; conversions: number };

const TRUNC: Record<Bucket, Prisma.Sql> = {
    day: Prisma.sql`to_char("day", 'YYYY-MM-DD')`,
    week: Prisma.sql`to_char(date_trunc('week', "day"), 'YYYY-MM-DD')`,
    month: Prisma.sql`to_char("day", 'YYYY-MM')`,
};

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (character) => `\\${character}`);

function inSpans(spans: ImportedSpan[]): Prisma.Sql {
    return Prisma.join(
        spans.map(
            (span) =>
                Prisma.sql`("importId" = ${span.importId} AND "day" >= ${span.from} AND "day" <= ${span.to})`,
        ),
        " OR ",
    );
}

// The rows a rule matches, with their completions and conversions, or null
// when nothing imported can match it.
function matching(
    projectId: string,
    spans: ImportedSpan[],
    rule: GoalRule,
    select: Prisma.Sql,
    group: Prisma.Sql,
): Prisma.Sql | null {
    if (rule.kind === "event") {
        if (rule.propertyKey !== undefined) return null;
        return Prisma.sql`
      SELECT ${select} SUM("count") AS completions, COALESCE(SUM("visitors"), 0) AS conversions
      FROM "ImportedEvent"
      WHERE "projectId" = ${projectId} AND "name" = ${rule.eventName} AND (${inSpans(spans)})
      ${group}`;
    }
    if (rule.kind === "page") {
        const path = rule.path.endsWith("*")
            ? Prisma.sql`"value" LIKE ${`${escapeLike(rule.path.slice(0, -1))}%`}`
            : Prisma.sql`"value" = ${rule.path}`;
        // A wildcard matches several pages, and a visitor seen on two of them that
        // day is in both counts: a day's conversions never exceed its visitors.
        return Prisma.sql`
      SELECT ${select} COALESCE(SUM("views"), 0) AS completions, SUM("conversions") AS conversions
      FROM (
        SELECT p."day", p."views", LEAST(p."visitors", COALESCE(t."visitors", p."visitors")) AS "conversions"
        FROM (
          SELECT "importId", "day", SUM("views") AS "views", SUM("visitors") AS "visitors"
          FROM "ImportedDay"
          WHERE "projectId" = ${projectId} AND "dimension" = 'path' AND ${path} AND (${inSpans(spans)})
          GROUP BY 1, 2
        ) p
        LEFT JOIN "ImportedDay" t ON t."importId" = p."importId" AND t."day" = p."day" AND t."dimension" = 'total' AND t."value" = ''
      ) q
      ${group}`;
    }
    return null;
}

/** The goal's imported completions and conversions over the spans' days. */
export async function importedGoal(
    projectId: string,
    spans: ImportedSpan[],
    rule: GoalRule,
): Promise<GoalTotals> {
    if (spans.length === 0) return { completions: 0, conversions: 0 };
    const query = matching(projectId, spans, rule, Prisma.empty, Prisma.empty);
    if (!query) return { completions: 0, conversions: 0 };
    const [row] =
        await prisma.$queryRaw<{ completions: bigint | null; conversions: bigint | null }[]>(query);
    return {
        completions: Number(row?.completions ?? 0),
        conversions: Number(row?.conversions ?? 0),
    };
}

/** The goal's imported conversions per bucket, labelled as the reports label buckets. */
export async function importedGoalByBucket(
    projectId: string,
    spans: ImportedSpan[],
    rule: GoalRule,
    bucket: Bucket,
): Promise<Map<string, number>> {
    if (spans.length === 0) return new Map();
    const query = matching(
        projectId,
        spans,
        rule,
        Prisma.sql`${TRUNC[bucket]} AS label,`,
        Prisma.sql`GROUP BY 1`,
    );
    if (!query) return new Map();
    const rows = await prisma.$queryRaw<{ label: string; conversions: bigint | null }[]>(query);
    return new Map(rows.map((row) => [row.label, Number(row.conversions ?? 0)]));
}
