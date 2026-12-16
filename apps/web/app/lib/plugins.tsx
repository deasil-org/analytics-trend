import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import type { AccountGlyph } from "../components/nav-icons.tsx";
import type { Locale } from "../i18n/locales.ts";
import type { Me } from "./dashboard.ts";

// What a plug-in may add to the dashboard. The public repository runs none
// (../plugins.ts); a build that adds its own replaces that list. A slot shows
// only with its plug-in, and a slot that reads the plug-in's view (from
// /api/me or the operator's accounts) only when that view is there.

export type WebPlugin = {
    /** The same name as the API plug-in, which keys its views. */
    name: string;
    /** Items in the account's menu, after the core's, in every language. */
    accountMenu?: {
        href: string;
        label: Record<Locale, string>;
        glyph: AccountGlyph;
        page: string;
        adminOnly?: boolean;
    }[];
    /** Items in the operator's menu, after the core's. Operator pages are English. */
    operatorMenu?: { href: string; label: string; page: string }[];
    /** One column in the operator's accounts table. */
    adminAccountColumn?: {
        header: string;
        Cell: ComponentType<{ accountId: string; view: unknown }>;
    };
    /** A notice at the top of every dashboard page. */
    Banner?: ComponentType<{ view: unknown; me: Me }>;
    /** A strip under the projects, beside the core's usage. */
    UsageStrip?: ComponentType<{ view: unknown; me: Me }>;
    /** A notice on the delete-account panel, before its button: what deleting means to the plug-in. */
    DeleteAccountNotice?: ComponentType<{ view: unknown; me: Me; accountId: string }>;
    /**
     * Other sites a plug-in page's forms may lead to, such as a payment
     * provider's checkout: Chrome applies form-action to the redirect after a
     * post. Exact https origins only (csp.server.ts drops anything else), for
     * that page alone.
     */
    formActions?: { path: string; origins: string[] }[];
};

const PluginsContext = createContext<readonly WebPlugin[]>([]);

export function PluginsProvider({
    plugins,
    children,
}: {
    plugins: readonly WebPlugin[];
    children: ReactNode;
}) {
    return <PluginsContext.Provider value={plugins}>{children}</PluginsContext.Provider>;
}

export function usePlugins(): readonly WebPlugin[] {
    return useContext(PluginsContext);
}

/** A plug-in's view of the account, or null when there is none to show. */
export function viewOf(plugins: Record<string, unknown> | undefined, name: string): unknown {
    return plugins?.[name] ?? null;
}

/** Each plug-in's banner, for the signed-in account. */
export function PluginBanners({ me }: { me: Me }) {
    const plugins = usePlugins();
    return (
        <>
            {plugins.map(({ name, Banner }) => {
                const view = viewOf(me.plugins, name);
                return Banner && view !== null ? <Banner key={name} view={view} me={me} /> : null;
            })}
        </>
    );
}

/** Each plug-in's strip under the projects. */
export function PluginUsageStrips({ me }: { me: Me }) {
    const plugins = usePlugins();
    return (
        <>
            {plugins.map(({ name, UsageStrip }) => {
                const view = viewOf(me.plugins, name);
                return UsageStrip && view !== null ? (
                    <UsageStrip key={name} view={view} me={me} />
                ) : null;
            })}
        </>
    );
}

/** Each plug-in's notice on the delete-account panel, for the signed-in account. */
export function PluginDeleteNotices({ me, accountId }: { me: Me; accountId: string }) {
    const plugins = usePlugins();
    return (
        <>
            {plugins.map(({ name, DeleteAccountNotice }) => {
                const view = viewOf(me.plugins, name);
                return DeleteAccountNotice && view !== null ? (
                    <DeleteAccountNotice key={name} view={view} me={me} accountId={accountId} />
                ) : null;
            })}
        </>
    );
}
