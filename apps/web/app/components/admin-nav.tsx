import { isSelfHosted, useSite } from "../lib/site.tsx";
// The operator's pages. Shown in the sidebar
// while an operator page is open, where every other page's navigation lives,
// so the operator screen needs no layout of its own.

export type AdminPage =
    | "logins"
    | "accounts"
    | "invitations"
    | "domains"
    | "protected-domains"
    | "invite-codes";

const PAGES: { page: AdminPage; label: string; href: string }[] = [
    { page: "logins", label: "Logins", href: "/admin" },
    { page: "accounts", label: "Accounts", href: "/admin/accounts" },
    { page: "invitations", label: "Invitations", href: "/admin/invitations" },
    { page: "domains", label: "Domain requests", href: "/admin/domains" },
    { page: "protected-domains", label: "Protected domains", href: "/admin/protected-domains" },
    { page: "invite-codes", label: "Invite codes", href: "/admin/invite-codes" },
];

export function AdminNav({
    current,
    pendingDomains,
}: {
    current?: AdminPage;
    pendingDomains: number | null;
}) {
    // Invite codes gate signup on analyticstrend.com only.
    const hosted = !isSelfHosted(useSite());
    return (
        <nav aria-label="Operator">
            <p className="sidebar-label">Operator</p>
            <ul className="sidebar-list">
                {PAGES.filter(({ page }) => hosted || page !== "invite-codes").map(
                    ({ page, label, href }) => (
                        <li key={page}>
                            <a href={href} aria-current={page === current ? "page" : undefined}>
                                {/* Nothing else tells an operator a domain is waiting. */}
                                {page === "domains" && pendingDomains
                                    ? `${label} · ${pendingDomains} waiting`
                                    : label}
                            </a>
                        </li>
                    ),
                )}
            </ul>
        </nav>
    );
}
