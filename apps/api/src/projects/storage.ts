import { prisma } from "../db.ts";
import type { Refused } from "../i18n/locale.ts";

// A website project's Storage setting. Off, the default, counts every web
// batch by the day's hash, with nothing stored on visitors' devices; on keeps
// the random ID the web SDK stores (collect/day-visitor.ts).

export function parseStorage(
    kind: string,
    input: unknown,
): { ok: true; storage: boolean } | ({ ok: false } & Refused) {
    if (kind !== "web") return { ok: false, error: "storageKind" };
    if (typeof input !== "boolean") return { ok: false, error: "storageInvalid" };
    return { ok: true, storage: input };
}

const WINDOW_MS = 7 * 86_400_000;

export type SnippetMismatch = "stores-an-id" | "stores-nothing";

/**
 * Whether the site's snippet disagrees with the setting, from the batches of
 * the last 7 days. With storage on, a site that asks for consent sends both
 * kinds of batch, so it is warned only when none carried an ID.
 */
export function snippetMismatch(
    project: { storage: boolean; storedIdSeenAt: Date | null; missingIdSeenAt: Date | null },
    now: Date,
): SnippetMismatch | undefined {
    const recent = (at: Date | null) => at !== null && now.getTime() - at.getTime() <= WINDOW_MS;
    if (!project.storage) return recent(project.storedIdSeenAt) ? "stores-an-id" : undefined;
    return recent(project.missingIdSeenAt) && !recent(project.storedIdSeenAt)
        ? "stores-nothing"
        : undefined;
}

export async function readStorage(
    projectId: string,
    now = new Date(),
): Promise<{ storage: boolean; snippet?: SnippetMismatch }> {
    const project = await prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { storage: true, storedIdSeenAt: true, missingIdSeenAt: true },
    });
    const snippet = snippetMismatch(project, now);
    return { storage: project.storage, ...(snippet ? { snippet } : {}) };
}
