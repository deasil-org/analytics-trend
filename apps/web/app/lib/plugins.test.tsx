import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Shell } from "../components/shell.tsx";
import { GeneralView } from "../routes/account-general.tsx";
import { AccountsView, type AdminAccount } from "../routes/admin-accounts.tsx";
import { OPERATOR } from "./admin-test-fixtures.ts";
import { expectNoAxeViolations } from "./axe.ts";
import { PluginsProvider, type WebPlugin } from "./plugins.tsx";
import { renderRoute } from "./render.tsx";
import { ACCOUNT, asRole } from "./test-fixtures.ts";

// Plug-ins in the dashboard: their menu items, banner, usage strip, operator
// pages and column, each shown only with the plug-in, and its view where it
// needs one.

const EXAMPLE: WebPlugin = {
    name: "example",
    accountMenu: [
        {
            href: "/account/example",
            label: { en: "Example", fr: "Exemple", es: "Ejemplo", pt: "Exemplo", de: "Beispiel" },
            glyph: "general",
            page: "account-example",
        },
        {
            href: "/account/example-admin",
            label: {
                en: "Example admin",
                fr: "Exemple admin",
                es: "Ejemplo admin",
                pt: "Exemplo admin",
                de: "Beispiel admin",
            },
            glyph: "general",
            page: "account-example-admin",
            adminOnly: true,
        },
    ],
    operatorMenu: [{ href: "/admin/example", label: "Example queue", page: "example" }],
    adminAccountColumn: {
        header: "Example",
        Cell: ({ view }) => <span>{`column ${String((view as { column: string }).column)}`}</span>,
    },
    Banner: ({ view }) => (
        <div role="status">{`banner ${String((view as { text: string }).text)}`}</div>
    ),
    UsageStrip: ({ view }) => <p>{`strip ${String((view as { text: string }).text)}`}</p>,
};

const withView = (view: unknown) => ({
    ...ACCOUNT,
    me: { ...ACCOUNT.me, plugins: { example: view } },
});
const shell = (
    context = withView({ text: "hello" }),
    plugins: WebPlugin[] = [EXAMPLE],
    locale: "en" | "fr" = "en",
) =>
    renderRoute(
        <PluginsProvider plugins={plugins}>
            <Shell context={context} page="account-example">
                <h1>Page</h1>
            </Shell>
        </PluginsProvider>,
        { locale },
    );
const accountNav = () => within(screen.getByRole("navigation", { name: /Account|Compte/ }));

describe("the account menu", () => {
    it("shows the plug-in's items to an admin, marking the open one", async () => {
        const { container } = shell();
        expect(accountNav().getByRole("link", { name: "Example" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(accountNav().getByRole("link", { name: "Example admin" })).toHaveAttribute(
            "href",
            "/account/example-admin",
        );
        await expectNoAxeViolations(container);
    });

    it("keeps an admin's item from a writer", () => {
        shell(asRole(withView({ text: "hello" }), "write"));
        expect(accountNav().queryByRole("link", { name: "Example admin" })).toBeNull();
        expect(accountNav().getByRole("link", { name: "Example" })).toBeInTheDocument();
    });

    it("speaks the page's language", () => {
        shell(withView({ text: "hello" }), [EXAMPLE], "fr");
        expect(accountNav().getByRole("link", { name: "Exemple" })).toBeInTheDocument();
    });
});

describe("the banner", () => {
    it("shows with the plug-in's view", () => {
        shell();
        expect(screen.getByText("banner hello")).toBeInTheDocument();
    });

    it("stays away without one", () => {
        shell(withView(null));
        expect(screen.queryByText(/^banner/)).toBeNull();
    });
});

describe("with no plug-ins", () => {
    it("adds nothing", () => {
        shell(withView({ text: "hello" }), []);
        expect(accountNav().queryByRole("link", { name: "Example" })).toBeNull();
        expect(screen.queryByText(/^banner/)).toBeNull();
    });
});

describe("the operator's pages", () => {
    const ACCOUNTS: AdminAccount[] = [
        {
            id: "a1",
            name: "Acme",
            members: [],
            projects: [],
            usage: 0,
            plugins: { example: { column: "a1" } },
        },
    ];
    const view = (plugins: WebPlugin[]) =>
        renderRoute(
            <PluginsProvider plugins={plugins}>
                <AccountsView context={OPERATOR} accounts={ACCOUNTS} />
            </PluginsProvider>,
        );

    it("list the plug-in's page and show its column", async () => {
        const { container } = view([EXAMPLE]);
        expect(screen.getByRole("navigation", { name: "Operator" })).toHaveTextContent(
            "Example queue",
        );
        expect(screen.getByRole("columnheader", { name: "Example" })).toBeInTheDocument();
        expect(screen.getByText("column a1")).toBeInTheDocument();
        await expectNoAxeViolations(container);
    });

    it("are as before with no plug-ins", () => {
        view([]);
        expect(screen.getByRole("navigation", { name: "Operator" })).not.toHaveTextContent(
            "Example queue",
        );
        expect(screen.queryByRole("columnheader", { name: "Example" })).toBeNull();
    });
});

describe("the routes", () => {
    it("put a plug-in's route before the page that answers everything else", async () => {
        vi.resetModules();
        vi.doMock("../plugin-routes.ts", () => ({
            pluginRoutes: [{ path: "example", file: "routes/not-found.tsx", id: "plugin-example" }],
        }));
        const routes = (await import("../routes.ts")).default as { id?: string; path?: string }[];
        const example = routes.findIndex((route) => route.id === "plugin-example");
        const everything = routes.findIndex((route) => route.path === "*");
        expect(example).toBeGreaterThan(-1);
        expect(example).toBeLessThan(everything);
        vi.doUnmock("../plugin-routes.ts");
    });
});

describe("the delete screen", () => {
    const NOTICE: WebPlugin = {
        name: "example",
        DeleteAccountNotice: ({ view, accountId }) => (
            <p>{`notice ${String((view as { text: string }).text)} for ${accountId}`}</p>
        ),
    };
    const general = (context: typeof ACCOUNT) =>
        renderRoute(
            <PluginsProvider plugins={[NOTICE]}>
                <GeneralView context={context} error={null} zones={["UTC"]} />
            </PluginsProvider>,
        );

    it("shows each plug-in's notice with its view, before the button", () => {
        general(withView({ text: "hello" }));
        const panel = screen.getByRole("region", { name: "Delete account" });
        const notice = within(panel).getByText(`notice hello for ${ACCOUNT.me.account.id}`);
        const button = within(panel).getByRole("button", { name: "Delete this account" });
        expect(
            notice.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it("shows nothing without the plug-in's view", () => {
        general(withView(undefined));
        expect(screen.queryByText(/^notice/)).toBeNull();
    });
});
