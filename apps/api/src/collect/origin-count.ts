import { prisma } from "../db.ts";

export const MAX_ORIGINS_PER_PROJECT = 50;

// Where a project's events came from, one upsert per batch. The cap keeps a sender cycling through invented hostnames from
// growing the table: past it, new origins share one row. Two batches racing
// for the last place may both get in; a soft cap is enough.
export async function countOrigin(
    projectId: string,
    key: string,
    counts: { accepted: number; refused: number },
    now = new Date(),
): Promise<void> {
    const known = await prisma.projectOrigin.findUnique({
        where: { projectId_origin: { projectId, origin: key } },
        select: { origin: true },
    });
    const origin =
        known ||
        (await prisma.projectOrigin.count({ where: { projectId } })) < MAX_ORIGINS_PER_PROJECT
            ? key
            : "(other)";
    await prisma.projectOrigin.upsert({
        where: { projectId_origin: { projectId, origin } },
        create: { projectId, origin, ...counts, firstSeenAt: now, lastSeenAt: now },
        update: {
            accepted: { increment: counts.accepted },
            refused: { increment: counts.refused },
            lastSeenAt: now,
        },
    });
}
