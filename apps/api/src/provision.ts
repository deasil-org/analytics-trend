import { isEntrypoint } from "./cli.ts";
import { randomBytes } from "node:crypto";
import { prisma } from "./db.ts";
import { isProjectKind, PROJECT_KINDS, type ProjectKind } from "./projects/kinds.ts";

// Write keys are public — they ship inside customers' extensions — so they
// authorise writes only, never reads. The "wk_" prefix makes them
// recognisable in a support conversation and greppable in a customer's repo.
export function generateWriteKey(): string {
    return `wk_${randomBytes(16).toString("hex")}`;
}

export async function provisionProject(
    accountName: string,
    projectName: string,
    kind: ProjectKind,
): Promise<{ accountId: string; projectId: string; writeKey: string }> {
    const account =
        (await prisma.account.findFirst({ where: { name: accountName } })) ??
        (await prisma.account.create({ data: { name: accountName } }));

    const project = await prisma.project.create({
        data: { name: projectName, kind, writeKey: generateWriteKey(), accountId: account.id },
    });

    return { accountId: account.id, projectId: project.id, writeKey: project.writeKey };
}

// CLI entrypoint: pnpm --filter api provision <account> <project> <web|extension|app>
if (isEntrypoint(import.meta.filename)) {
    const [, , accountName, projectName, kind] = process.argv;
    if (!accountName || !projectName || !isProjectKind(kind)) {
        console.error(
            `Usage: pnpm --filter api provision <account> <project> <${PROJECT_KINDS.join("|")}>`,
        );
        process.exit(1);
    }
    const result = await provisionProject(accountName, projectName, kind);
    console.log(`Project ${projectName} created.`);
    console.log(`  projectId: ${result.projectId}`);
    console.log(`  writeKey:  ${result.writeKey}`);
    await prisma.$disconnect();
}
