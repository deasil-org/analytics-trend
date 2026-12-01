import { prisma } from "../db.ts";

const MIN_INTERVAL_MS = 60_000;

// When a project last received events, by the server's clock. A conditional update, so a busy project costs one write a minute
// rather than one per batch, and two batches at once cannot fight over it.
export async function touchReceived(projectId: string, now = new Date()): Promise<void> {
    await prisma.project.updateMany({
        where: {
            id: projectId,
            OR: [
                { lastReceivedAt: null },
                { lastReceivedAt: { lte: new Date(now.getTime() - MIN_INTERVAL_MS) } },
            ],
        },
        data: { lastReceivedAt: now },
    });
}
