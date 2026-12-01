import { Badge, Button } from "deasil-components";
import { useT } from "../i18n/react.tsx";
import { Form } from "react-router";
import { roleLabel, type Me } from "../lib/dashboard.ts";
import { UpDown } from "./nav-icons.tsx";

/**
 * Which account's data is on screen, and the way to another. A disclosure
 * rather than a menu widget: it needs no script to open, and every choice
 * inside is an ordinary form a keyboard reaches in order.
 */
export function AccountSwitcher({ me }: { me: Me }) {
    const t = useT("dashboard");
    return (
        <details className="account-switcher">
            <summary>
                {/* The first and boldest line, because the account name is what
            identifies whose data is on screen. */}
                <span className="account-switcher-name">{me.account.name}</span>
                {/* In words, so it reads the same to a screen reader and in forced
            colours: this account has a verified domain. */}
                <span className="account-switcher-tags">
                    {me.account.isOrganization ? (
                        <Badge tone="accent">{t("organization")}</Badge>
                    ) : null}
                    <Badge>{roleLabel(me.account.role, t)}</Badge>
                </span>
                <UpDown />
            </summary>

            <ul className="sidebar-list">
                {me.accounts.map((account) =>
                    account.id === me.account.id ? (
                        <li key={account.id}>
                            <span aria-current="true" className="account-switcher-current">
                                {account.name}{" "}
                                <span className="muted">{roleLabel(account.role, t)}</span>
                            </span>
                        </li>
                    ) : (
                        <li key={account.id}>
                            <Form method="post" action="/switch-account">
                                <input type="hidden" name="accountId" value={account.id} />
                                <Button type="submit" variant="plain" size="sm">
                                    {account.name}{" "}
                                    <span className="muted">{roleLabel(account.role, t)}</span>
                                </Button>
                            </Form>
                        </li>
                    ),
                )}
                <li>
                    <a href="/account">{t("accountSettings")}</a>
                </li>
                <li>
                    <a href="/accounts/new">{t("createAccount")}</a>
                </li>
            </ul>
        </details>
    );
}
