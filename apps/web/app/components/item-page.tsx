import { Button, Link, Menu } from "deasil-components";
import { Icon } from "deasil-components/icons";
import { PageHeader } from "deasil-components/views";
import { ArrowLeft, Ellipsis } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "../i18n/react.tsx";
import "./item-page.css";

// Item pages send their forms as every page here does.
export { RouteForm } from "./route-form.tsx";

/**
 * A page that adds or changes one item: its header
 * and its form in one readable column, in place of the list it came from.
 */
export function ItemPage({ children }: { children: ReactNode }) {
    return <div className="item-page">{children}</div>;
}

/**
 * The top of an item page: the way back to the list, with an arrow, and then
 * what the page is. The link's words say where it goes, so the arrow is only
 * drawn. `back.href` carries the list's range and filters, so going back
 * lands where the person left.
 */
export function ItemHeader({
    back,
    title,
    description,
    actions,
}: {
    back: { href: string; label: string };
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <PageHeader
            breadcrumbs={<BackLink {...back} />}
            title={title}
            description={description}
            actions={actions}
        />
    );
}

/** The way back to a list, with an arrow before its words. */
export function BackLink({ href, label }: { href: string; label: string }) {
    return (
        <Link href={href} tone="neutral" className="item-back">
            <Icon icon={ArrowLeft} size="sm" />
            {label}
        </Link>
    );
}

/**
 * What can be done to one item of a list, behind a button with three dots
 * that is named for the item. Its children are the library's `MenuItem`s: a
 * link to the item's page, and the actions that ask first. On a phone the
 * menu is a sheet from the bottom.
 */
export function RowMenu({ name, children }: { name: string; children: ReactNode }) {
    const t = useT("dashboard");
    const label = t("actionsFor", { name });
    return (
        <Menu
            label={label}
            placement="bottom end"
            trigger={
                <Button variant="plain" size="sm" aria-label={label} className="row-menu">
                    <Icon icon={Ellipsis} size="md" />
                </Button>
            }
        >
            {children}
        </Menu>
    );
}
