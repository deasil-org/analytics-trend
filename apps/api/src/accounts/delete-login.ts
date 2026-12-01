import { prisma } from "../db.ts";
import type { Refused } from "../i18n/locale.ts";

// Deleting a login, by the person or the
// operator. Never while it is an account's only admin: that account would be
// left with nobody able to manage or delete it, so its deletion comes first.
// Memberships, access tokens, reset and confirmation tokens and the email
// record go with the login, by cascade.
export async function deleteLogin(input: {
    userId: string;
    confirmEmail: string;
}): Promise<
    | { ok: true }
    | ({ ok: false; status: 400 | 404 | 409; accounts?: { id: string; name: string }[] } & Refused)
> {
    const user = await prisma.user.findUnique({
        where: { id: input.userId },
        select: {
            email: true,
            memberships: {
                where: { role: "admin" },
                select: { account: { select: { id: true, name: true } } },
            },
        },
    });
    if (!user) return { ok: false, status: 404, error: "noSuchLogin" };
    if (input.confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
        return { ok: false, status: 400, error: "typeEmailToDelete" };
    }

    const blocking: { id: string; name: string }[] = [];
    for (const { account } of user.memberships) {
        if (!account) continue;
        const otherAdmins = await prisma.membership.count({
            where: { accountId: account.id, role: "admin", userId: { not: input.userId } },
        });
        if (otherAdmins === 0) blocking.push(account);
    }
    if (blocking.length > 0) {
        return { ok: false, status: 409, error: "deleteAccountsFirst", accounts: blocking };
    }

    await prisma.user.delete({ where: { id: input.userId } });
    return { ok: true };
}
