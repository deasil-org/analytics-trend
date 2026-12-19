import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import {
    APP,
    EXTENSION,
    SITE,
    accountRoutes,
    asRole,
    json,
    mockApi,
    projectContext,
} from "../lib/test-fixtures.ts";
import { action, SettingsView } from "./settings.tsx";

const WRITE_KEY = "wk_0123456789abcdef0123456789abcdef";

function renderSettings(overrides: Partial<Parameters<typeof SettingsView>[0]> = {}) {
    return renderRoute(
        <SettingsView
            context={projectContext(EXTENSION)}
            writeKey={WRITE_KEY}
            notice={null}
            {...overrides}
        />,
    );
}

function formRequest(fields: Record<string, string>): Request {
    return new Request("http://localhost/projects/p-ext/settings", {
        method: "POST",
        body: new URLSearchParams(fields),
    });
}

describe("SettingsView", () => {
    it("shows a reader the key but no way to rotate it or delete the project", () => {
        renderSettings({ context: asRole(projectContext(EXTENSION), "read") });

        expect(screen.getByText(WRITE_KEY)).toBeTruthy();
        expect(screen.queryByRole("button", { name: /rotate write key/i })).toBeNull();
        expect(screen.queryByRole("button", { name: /delete this project/i })).toBeNull();
    });

    it("lets a writer rotate the key but not delete the project", () => {
        renderSettings({ context: asRole(projectContext(EXTENSION), "write") });

        expect(screen.getByRole("button", { name: /rotate write key/i })).toBeTruthy();
        expect(screen.queryByRole("button", { name: /delete this project/i })).toBeNull();
    });

    it("shows the project's details and its write key in monospace", () => {
        renderSettings();

        expect(screen.getByText(WRITE_KEY).className).toMatch(/identifier/);
        expect(screen.getByText("Browser extension", { selector: "dd" })).toBeTruthy();
        expect(screen.getByText("September 20, 2026")).toBeTruthy();
    });

    it("offers to copy the write key", () => {
        renderSettings();

        expect(screen.getByRole("button", { name: /copy key/i })).toBeTruthy();
    });

    it("states the retention policy in days rather than making someone ask", () => {
        renderSettings();

        expect(screen.getByText(/kept for 90 days/i)).toBeTruthy();
    });

    it("requires an explicit acknowledgement before rotating the key", () => {
        renderSettings();

        // Rotating breaks every already-installed copy until each one updates. A
        // single unguarded button is how that happens by accident.
        expect(screen.getByLabelText(/events sent with the old key will stop/i)).toBeRequired();
    });

    it("makes deletion cost more than one click", () => {
        renderSettings();

        expect(screen.getByLabelText(/type my extension to confirm/i)).toBeRequired();
    });

    it("announces the result of an action politely", () => {
        renderSettings({ notice: "Write key rotated." });

        expect(screen.getByRole("status").textContent).toMatch(/rotated/i);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderSettings();

        await expectNoAxeViolations(container);
    });

    it("lets a writer rename the project from its panel", () => {
        renderSettings({ context: asRole(projectContext(EXTENSION), "write") });
        const panel = within(screen.getByRole("region", { name: "Project" }));
        expect(panel.getByRole("textbox", { name: "Name" })).toHaveValue(EXTENSION.name);
        expect(panel.getByRole("button", { name: "Rename" })).toHaveAttribute("type", "submit");
    });

    it("shows a reader the name without a way to change it", () => {
        renderSettings({ context: asRole(projectContext(EXTENSION), "read") });
        const panel = within(screen.getByRole("region", { name: "Project" }));
        expect(panel.queryByRole("textbox", { name: "Name" })).toBeNull();
        expect(panel.getByText(EXTENSION.name)).toBeTruthy();
    });

    it("makes Save and Download raw events the panels' main actions", () => {
        renderSettings({
            context: projectContext(SITE),
            origins: {
                kind: "web",
                allowedOrigins: [],
                allowAnyFirefoxSafari: true,
                seen: [],
                warning: null,
            },
        });
        expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute(
            "data-variant",
            "solid",
        );
        expect(screen.getByRole("button", { name: "Download raw events" })).toHaveAttribute(
            "data-variant",
            "solid",
        );
        expect(screen.getByRole("button", { name: /rotate write key/i })).toHaveAttribute(
            "data-variant",
            "outlined",
        );
    });
});

describe("settings action", () => {
    const params = { projectId: "p-ext" };

    it("renames through the API and says so", async () => {
        const api = mockApi((method, path) =>
            method === "PATCH" && path === "/api/projects/p-ext"
                ? json({
                      project: {
                          id: "p-ext",
                          name: "Renamed",
                          kind: "extension",
                          createdAt: "2026-09-01T00:00:00.000Z",
                      },
                  })
                : accountRoutes(method, path),
        );
        const result = await action({
            request: formRequest({ intent: "rename", name: "Renamed" }),
            params,
        });
        api.restore();
        expect(api.calls).toContain("PATCH /api/projects/p-ext");
        expect(result).toEqual({ notice: "Renamed to Renamed." });
    });

    it("shows the API's reason when a rename is refused", async () => {
        const api = mockApi((method, path) =>
            method === "PATCH"
                ? json({ error: "Name is required, up to 80 characters" }, 400)
                : accountRoutes(method, path),
        );
        const result = await action({
            request: formRequest({ intent: "rename", name: "x".repeat(81) }),
            params,
        });
        api.restore();
        expect(result).toEqual({ notice: "Name is required, up to 80 characters" });
    });

    it("refuses to rotate without the acknowledgement", async () => {
        const api = mockApi(accountRoutes);

        const result = await action({ request: formRequest({ intent: "rotate" }), params });
        api.restore();

        expect((result as { notice: string }).notice).toMatch(/confirm the change/i);
        expect(api.calls.some((call) => call.includes("rotate-key"))).toBe(false);
    });

    it("refuses to delete when the typed name does not match", async () => {
        const api = mockApi(accountRoutes);

        const result = await action({
            request: formRequest({ intent: "delete", confirmName: "my extension" }),
            params,
        });
        api.restore();

        // Checked on the server, not only by the form's required input: that input
        // stops an accidental click but is trivially bypassed by anything posting
        // directly, and this deletes a customer's entire history.
        expect((result as { notice: string }).notice).toMatch(/type my extension exactly/i);
        expect(api.calls.some((call) => call.startsWith("DELETE"))).toBe(false);
    });

    it("deletes the project named in the URL when the typed name matches", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" ? new Response(null, { status: 204 }) : accountRoutes(method, path),
        );

        const result = await action({
            request: formRequest({ intent: "delete", confirmName: "My Extension" }),
            params,
        });
        api.restore();

        expect(api.calls).toContain("DELETE /api/projects/p-ext");
        expect((result as Response).status).toBe(302);
        expect((result as Response).headers.get("location")).toBe("/projects");
    });

    it("keeps the range and filters in the menu, for the way back to a report", () => {
        const scope = {
            range: { kind: "preset", days: 7 } as const,
            filters: [{ dimension: "country" as const, value: "CA" }],
        };
        renderRoute(
            <SettingsView
                context={projectContext(SITE)}
                writeKey={WRITE_KEY}
                notice={null}
                scope={scope}
            />,
        );
        const sections = within(screen.getByRole("list", { name: "Reports" }));
        expect(sections.getByRole("link", { name: "Overview" })).toHaveAttribute(
            "href",
            "/projects/p-site?range=7&filter=country%3ACA",
        );
    });
});

describe("the created date", () => {
    it("is shown in the account's zone", () => {
        const base = projectContext(EXTENSION);
        const context = {
            ...base,
            me: { ...base.me, account: { ...base.me.account, timeZone: "America/Toronto" } },
            project: { ...base.project, createdAt: "2026-07-01T03:30:00.000Z" },
        };
        renderSettings({ context });
        expect(screen.getByText("June 30, 2026")).toBeTruthy();
    });
});

describe("the allowed domains intents", () => {
    const params = { projectId: "p-ext" };

    it("saves the list, one per line, blank lines dropped, with the Firefox and Safari setting", async () => {
        let sent: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "PUT" && path === "/api/projects/p-ext/origins") {
                sent = JSON.parse(String(init?.body));
                return new Response("{}", { status: 200 });
            }
            return accountRoutes(method, path);
        });
        const result = await action({
            request: formRequest({ intent: "save-origins", allowedOrigins: "abc\n\n  def  \n" }),
            params,
        });
        api.restore();
        expect(sent).toEqual({ allowedOrigins: ["abc", "def"], allowAnyFirefoxSafari: false });
        expect(result).toEqual({ notice: "Allowed domains saved." });
    });

    it("allows one origin, and gives the API's reason when it refuses", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/projects/p-ext/origins/allow"
                ? new Response(JSON.stringify({ error: "At most 20 entries" }), { status: 400 })
                : accountRoutes(method, path),
        );
        const result = await action({
            request: formRequest({ intent: "allow-origin", origin: "x.test" }),
            params,
        });
        api.restore();
        expect(result).toEqual({ notice: "At most 20 entries" });
    });
});

describe("the allowed domains panel on Settings", () => {
    it("appears when the origins loaded", () => {
        renderSettings({
            origins: {
                kind: "extension",
                allowedOrigins: [],
                allowAnyFirefoxSafari: true,
                seen: [],
                warning: null,
            },
        });
        expect(screen.getByRole("region", { name: "Allowed extensions" })).toBeTruthy();
    });
});

describe("settings in the demo", () => {
    it("does not exist", async () => {
        const { loader } = await import("./settings.tsx");
        const api = mockApi((method, path) => {
            if (path === "/api/demo/projects")
                return new Response(
                    JSON.stringify({ projects: [{ ...EXTENSION, id: "p-demo" }] }),
                    { status: 200 },
                );
            if (path === "/api/me" || path === "/api/projects/summary")
                return new Response("{}", { status: 401 });
            return undefined;
        });
        const thrown = await loader({
            request: new Request("http://localhost/projects/p-demo/settings"),
            params: { projectId: "p-demo" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });
});

describe("exporting raw events", () => {
    it("is offered to Admins only, with the 90 days that are kept at most", () => {
        const { unmount } = renderSettings({ context: asRole(projectContext(SITE), "admin") });
        const form = screen.getByRole("form", { name: "Export raw events" });
        expect(form).toHaveAttribute("action", "/projects/p-site/settings/events.csv");
        // The choices the form can send, from the select behind the library's list.
        expect(
            [...form.querySelectorAll('select[name="range"] option')]
                .map((option) => option.getAttribute("value"))
                .filter(Boolean),
        ).toEqual(["7", "30", "90"]);
        expect(form.querySelector<HTMLSelectElement>('select[name="range"]')?.value).toBe("90");
        expect(
            within(form).getByText(
                /replaces visitor ids with tokens that match within the file only/,
            ),
        ).toBeTruthy();
        unmount();
        for (const role of ["write", "read"] as const) {
            const rendered = renderSettings({ context: asRole(projectContext(SITE), role) });
            expect(screen.queryByRole("form", { name: "Export raw events" })).toBeNull();
            rendered.unmount();
        }
    });

    it("has no accessibility violations", async () => {
        const { container } = renderSettings({ context: asRole(projectContext(SITE), "admin") });
        await expectNoAxeViolations(container);
    });
});

describe("SettingsView, for an app", () => {
    // An app accepts requests from anywhere: its write key is its credential, so
    // there is no list of allowed origins to keep.
    it("names the kind and has no allowed-origins panel", () => {
        renderSettings({
            context: projectContext(APP),
            origins: {
                kind: "app",
                allowedOrigins: [],
                allowAnyFirefoxSafari: false,
                seen: [],
                warning: null,
            },
        });
        expect(screen.getByText("App", { selector: "dd" })).toBeTruthy();
        expect(screen.queryByRole("heading", { name: /Allowed (domains|extensions)/ })).toBeNull();
    });
});

describe("importing history", () => {
    const DONE = {
        id: "i1",
        source: "plausible" as const,
        status: "done" as const,
        label: null,
        hostname: null,
        from: "2023-01-01",
        to: "2024-01-31",
        progress: 100,
        error: null,
        withheld: false,
        truncated: false,
        createdAt: "2026-09-20T10:00:00.000Z",
    };

    it("shows an Admin of a website the imports and the way to start one", () => {
        renderSettings({ context: projectContext(SITE), imports: [DONE] });
        const panel = screen.getByRole("region", { name: "Import history" });
        expect(within(panel).getByText("Plausible")).toBeTruthy();
        expect(
            within(panel).getByRole("link", { name: "Import history" }).getAttribute("href"),
        ).toBe(`/projects/${SITE.id}/import`);
        expect(
            within(panel).getByRole("button", { name: "Delete the Plausible import" }),
        ).toBeTruthy();
    });

    it("is not offered to a reader, nor on an extension", () => {
        renderSettings({ context: asRole(projectContext(SITE), "read"), imports: null });
        expect(screen.queryByRole("region", { name: "Import history" })).toBeNull();
    });

    it("deletes an import", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === `/api/projects/${SITE.id}/imports/i1`
                ? new Response(null, { status: 204 })
                : accountRoutes(method, path),
        );
        const request = new Request(`http://localhost/projects/${SITE.id}/settings`, {
            method: "POST",
            body: new URLSearchParams({ intent: "delete-import", importId: "i1" }),
        });
        const result = await action({ request, params: { projectId: SITE.id } });
        api.restore();
        expect(api.calls).toContain(`DELETE /api/projects/${SITE.id}/imports/i1`);
        expect(result).toEqual({ notice: "The import was deleted, and its days with it." });
    });
});

describe("the uninstall page panel on Settings", () => {
    const PAGE = "https://deasil.space/extensions/audio-mixer#feedback";

    it("lets a writer set the page an extension's browser opens after an uninstall", () => {
        renderSettings({ uninstallPage: { uninstallPage: PAGE } });
        const panel = screen.getByRole("region", { name: "After an uninstall" });
        const field = within(panel).getByRole("textbox", { name: "Open this page" });
        expect((field as HTMLInputElement).value).toBe(PAGE);
        expect(within(panel).getByRole("button", { name: "Save" })).toBeTruthy();
    });

    it("shows a reader the page, but no way to change it", () => {
        renderSettings({
            context: asRole(projectContext(EXTENSION), "read"),
            uninstallPage: { uninstallPage: PAGE },
        });
        const panel = screen.getByRole("region", { name: "After an uninstall" });
        expect(within(panel).queryByRole("textbox")).toBeNull();
        expect(within(panel).getByText(PAGE)).toBeTruthy();
        expect(
            within(panel).getByText("Only members who can change the project can set this page."),
        ).toBeTruthy();
    });

    it("is not offered for a website", () => {
        renderSettings({
            context: projectContext(SITE),
            uninstallPage: { uninstallPage: null },
        });
        expect(screen.queryByRole("region", { name: "After an uninstall" })).toBeNull();
    });
});

describe("the uninstall page intent", () => {
    const params = { projectId: "p-ext" };

    it("saves the page, and clears it when the field is empty", async () => {
        const sent: unknown[] = [];
        const api = mockApi((method, path, init) => {
            if (method === "PUT" && path === "/api/projects/p-ext/uninstall-page") {
                sent.push(JSON.parse(String(init?.body)));
                return new Response("{}", { status: 200 });
            }
            return accountRoutes(method, path);
        });
        const saved = await action({
            request: formRequest({
                intent: "save-uninstall-page",
                uninstallPage: " https://a.test/bye ",
            }),
            params,
        });
        await action({
            request: formRequest({ intent: "save-uninstall-page", uninstallPage: "  " }),
            params,
        });
        api.restore();
        expect(sent).toEqual([{ uninstallPage: "https://a.test/bye" }, { uninstallPage: null }]);
        expect(saved).toEqual({ notice: "Uninstall page saved." });
    });

    it("gives the API's reason when it refuses", async () => {
        const api = mockApi((method, path) =>
            method === "PUT" && path === "/api/projects/p-ext/uninstall-page"
                ? new Response(JSON.stringify({ error: "The page must be an https address" }), {
                      status: 400,
                  })
                : accountRoutes(method, path),
        );
        const result = await action({
            request: formRequest({ intent: "save-uninstall-page", uninstallPage: "http://a" }),
            params,
        });
        api.restore();
        expect(result).toEqual({ notice: "The page must be an https address" });
    });
});

describe("the Storage panel on Settings", () => {
    it("the settings page shows the switch off by default and confirms a change", () => {
        renderSettings({ context: projectContext(SITE), storage: { storage: false } });
        const panel = screen.getByRole("region", { name: "Storage" });
        expect(within(panel).getByText(/Storage is off: nothing is stored/)).toBeTruthy();
        // Turning it on says what it asks of the site, and links to when to.
        expect(within(panel).getByText(/usually needs the visitor's consent first/)).toBeTruthy();
        expect(
            within(panel)
                .getByRole("link", { name: "When to turn Storage on" })
                .getAttribute("href"),
        ).toMatch(/guide\/storage$/);
        const confirm = within(panel).getByRole("checkbox", { name: "I understand what changes" });
        expect((confirm as HTMLInputElement).required).toBe(true);
        expect(within(panel).getByRole("button", { name: "Turn Storage on" })).toBeTruthy();
    });

    it("offers to turn it off when it is on, saying what that changes", () => {
        renderSettings({ context: projectContext(SITE), storage: { storage: true } });
        const panel = screen.getByRole("region", { name: "Storage" });
        expect(within(panel).getByText(/Storage is on: the script keeps a random ID/)).toBeTruthy();
        expect(within(panel).getByText(/retention cohorts stop growing/)).toBeTruthy();
        expect(within(panel).getByRole("button", { name: "Turn Storage off" })).toBeTruthy();
    });

    it("warns when the site's snippet disagrees with the setting", () => {
        renderSettings({
            context: projectContext(SITE),
            storage: { storage: false, snippet: "stores-an-id" },
        });
        expect(screen.getByText(/This site's snippet still stores an ID/)).toBeTruthy();
    });

    it("shows a reader the setting, but no way to change it", () => {
        renderSettings({
            context: asRole(projectContext(SITE), "read"),
            storage: { storage: false },
        });
        const panel = screen.getByRole("region", { name: "Storage" });
        expect(within(panel).queryByRole("button")).toBeNull();
        expect(
            within(panel).getByText("Only members who can change the project can change Storage."),
        ).toBeTruthy();
    });

    it("is not offered for an extension", () => {
        renderSettings({ storage: { storage: false } });
        expect(screen.queryByRole("region", { name: "Storage" })).toBeNull();
    });
});

describe("the storage intent", () => {
    it("sends the new setting, and says it was saved", async () => {
        const sent: unknown[] = [];
        const api = mockApi((method, path, init) => {
            if (method === "PUT" && path === "/api/projects/p-site/storage") {
                sent.push(JSON.parse(String(init?.body)));
                return json({ storage: true });
            }
            return accountRoutes(method, path);
        });
        const saved = await action({
            request: new Request("http://localhost/projects/p-site/settings", {
                method: "POST",
                body: new URLSearchParams({
                    intent: "save-storage",
                    storage: "on",
                    confirm: "yes",
                }),
            }),
            params: { projectId: "p-site" },
        });
        await action({
            request: new Request("http://localhost/projects/p-site/settings", {
                method: "POST",
                body: new URLSearchParams({
                    intent: "save-storage",
                    storage: "off",
                    confirm: "yes",
                }),
            }),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(sent).toEqual([{ storage: true }, { storage: false }]);
        expect(saved).toEqual({ notice: "Storage saved." });
    });
});

describe("the storage intent without its confirmation", () => {
    it("changes nothing, and says to confirm first", async () => {
        const sent: unknown[] = [];
        const api = mockApi((method, path, init) => {
            if (method === "PUT" && path === "/api/projects/p-site/storage") {
                sent.push(JSON.parse(String(init?.body)));
                return json({ storage: true });
            }
            return accountRoutes(method, path);
        });
        const result = await action({
            request: new Request("http://localhost/projects/p-site/settings", {
                method: "POST",
                body: new URLSearchParams({ intent: "save-storage", storage: "on" }),
            }),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(sent).toEqual([]);
        expect(result).toEqual({
            notice: "Confirm the change before changing Storage.",
        });
    });
});
