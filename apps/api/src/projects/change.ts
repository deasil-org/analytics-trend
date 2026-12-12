import type { ReportResult } from "../analytics/routes.ts";
import type { Role } from "../accounts/access.ts";
import { prisma } from "../db.ts";
import { generateWriteKey } from "../provision.ts";
import { isProjectKind } from "./kinds.ts";

// Creating a project: one place for the dashboard's route and the MCP tool, so
// both check the same rules and answer with the same project.

export const MAX_NAME_LENGTH = 80;

/** A new project in the account, which the caller has already been authorised to change. */
// A Read or Write creator gets the project on their own list; nobody else
// does, and an Admin needs no list.
export async function createProject(
    accountId: string,
    input: unknown,
    creator: { userId: string; role: Role },
): Promise<ReportResult> {
    const body = (input ?? {}) as { name?: unknown; kind?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const kind = typeof body.kind === "string" ? body.kind : "";

    if (!name || name.length > MAX_NAME_LENGTH) {
        return { status: 400, error: "nameRequired", params: { max: MAX_NAME_LENGTH } };
    }
    if (!isProjectKind(kind)) {
        return { status: 400, error: "projectKind" };
    }

    const project = await prisma.project.create({
        data: {
            name,
            kind,
            writeKey: generateWriteKey(),
            accountId,
            ...(creator.role === "admin"
                ? {}
                : { members: { create: { userId: creator.userId, accountId } } }),
        },
        select: { id: true, name: true, kind: true, writeKey: true, createdAt: true },
    });
    return { status: 201, body: project };
}
