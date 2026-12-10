import { prisma } from "../db.ts";
import type { Refused } from "../i18n/locale.ts";

// The page a browser opens after an extension is removed. The collector's
// uninstall link counts the uninstall, then sends the person here with
// nothing of theirs attached, so the page is the project's choice alone and
// can never be steered by whoever calls the link.

export const MAX_UNINSTALL_PAGE_LENGTH = 2048;

export function parseUninstallPage(
    kind: string,
    input: unknown,
): { ok: true; uninstallPage: string | null } | ({ ok: false } & Refused) {
    if (input === null || input === undefined) return { ok: true, uninstallPage: null };
    if (typeof input !== "string") return { ok: false, error: "uninstallPageInvalid" };
    const page = input.trim();
    // Clearing is always allowed, so a project that changed kind can drop it.
    if (page === "") return { ok: true, uninstallPage: null };
    if (kind !== "extension") return { ok: false, error: "uninstallPageKind" };
    if (page.length > MAX_UNINSTALL_PAGE_LENGTH)
        return { ok: false, error: "uninstallPageInvalid" };
    let url: URL;
    try {
        url = new URL(page);
    } catch {
        return { ok: false, error: "uninstallPageInvalid" };
    }
    if (url.protocol !== "https:" || url.username !== "" || url.password !== "")
        return { ok: false, error: "uninstallPageInvalid" };
    // Saved as the parser read it, which is how the browser will follow it:
    // the missing slash restored, a non-Latin host or path in ASCII, so the
    // Location header is always valid and always lands where it was checked.
    if (url.href.length > MAX_UNINSTALL_PAGE_LENGTH)
        return { ok: false, error: "uninstallPageInvalid" };
    return { ok: true, uninstallPage: url.href };
}

export async function readUninstallPage(projectId: string) {
    const { uninstallPage } = await prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { uninstallPage: true },
    });
    return { uninstallPage };
}
