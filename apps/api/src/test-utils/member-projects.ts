import { prisma } from "../db.ts";

// For tests whose subject is not which projects a member sees: gives every
// Read and Write member of the account every project it has now, as the
// migration did for the members there were. Call it once the test's members
// and projects exist.
export async function listEveryProject(accountId: string): Promise<void> {
    const [members, projects] = await Promise.all([
        prisma.membership.findMany({
            where: { accountId, role: { not: "admin" } },
            select: { userId: true },
        }),
        prisma.project.findMany({ where: { accountId }, select: { id: true } }),
    ]);
    await prisma.membershipProject.createMany({
        data: members.flatMap(({ userId }) =>
            projects.map(({ id }) => ({ userId, accountId, projectId: id })),
        ),
        skipDuplicates: true,
    });
}

// For tests whose subject is not which projects an invitation gives: every
// project the account has now, or none for an Admin's.
export async function everyProjectFor(accountId: string, role: string): Promise<string[]> {
    if (role === "admin") return [];
    const projects = await prisma.project.findMany({ where: { accountId }, select: { id: true } });
    return projects.map(({ id }) => id);
}
