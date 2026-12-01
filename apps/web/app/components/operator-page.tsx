import { FormMessage } from "deasil-components";
import { PageHeader } from "deasil-components/views";
import type { ReactNode } from "react";
import type { AccountContext } from "../lib/dashboard.ts";
import type { AdminPage } from "./admin-nav.tsx";
import { BackLink } from "./item-page.tsx";
import { Shell } from "./shell.tsx";
import "./operator-page.css";

/** What an operator's action answered: done, or why not. */
export type OperatorNotice = { text: string; failed?: boolean } | null;

/**
 * One of the operator's pages: its header, what
 * the last action answered, and the page. Drawn from the component library,
 * as every page is. The operator's pages are in
 * English only.
 */
export function OperatorPage({
    context,
    page,
    back,
    title,
    description,
    actions,
    notice = null,
    children,
}: {
    context: AccountContext;
    page: AdminPage;
    // The way back, on a page under one of the operator's lists.
    back?: { href: string; label: string };
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
    notice?: OperatorNotice;
    children: ReactNode;
}) {
    return (
        <Shell context={context} page="admin" operatorPage={page}>
            <div className="operator-page">
                <PageHeader
                    breadcrumbs={back ? <BackLink {...back} /> : undefined}
                    title={title}
                    description={description}
                    actions={actions}
                />
                {notice ? (
                    <FormMessage tone={notice.failed ? "danger" : "success"} title={notice.text} />
                ) : null}
                {children}
            </div>
        </Shell>
    );
}
