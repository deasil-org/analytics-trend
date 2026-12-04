import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { allMessages } from "../i18n/messages.server.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { json, mockApi } from "../lib/test-fixtures.ts";
import {
    action,
    loader,
    WEBFLOW_CODES,
    WebflowPage,
    type WebflowCode,
    type WebflowState,
} from "./webflow.tsx";

// The page Webflow sends someone to after they allow our app on their site:
// paste the key, add, change or remove.

const KEY = "wk_0123456789abcdef0123456789abcdef";
const PASTE: WebflowState = {
    view: "connected",
    site: "Acme Bakery",
    installedKey: null,
    linkEvents: false,
    change: false,
};
const INSTALLED: WebflowState = { ...PASTE, installedKey: KEY };

function page(props: Partial<Parameters<typeof WebflowPage>[0]> = {}, locale: "en" | "fr" = "en") {
    return renderRoute(<WebflowPage state={PASTE} done={null} refusal={null} {...props} />, {
        locale,
    });
}

async function thrown(promise: Promise<unknown>): Promise<Response> {
    try {
        await promise;
    } catch (response) {
        if (response instanceof Response) return response;
        throw response;
    }
    throw new Error("expected a redirect");
}

function post(fields: Record<string, string>, url = "http://localhost/webflow") {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    return new Request(url, { method: "POST", body: form });
}

describe("the Webflow page's loader and action", () => {
    it("hands Webflow's code to the API and lands on a clean address", async () => {
        let sent: unknown;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/webflow/callback") {
                sent = JSON.parse(String(init?.body));
                return new Response(JSON.stringify({ site: { name: "Acme Bakery" } }), {
                    status: 200,
                    headers: {
                        "content-type": "application/json",
                        "set-cookie": "session=webflow",
                    },
                });
            }
            return undefined;
        });
        const response = await thrown(
            loader({ request: new Request("http://localhost/webflow?code=abc") }),
        );
        const french = await thrown(
            loader({ request: new Request("http://localhost/fr/webflow?code=abc") }),
        );
        api.restore();

        expect(sent).toEqual({ code: "abc" });
        expect(response.headers.get("location")).toBe("/webflow");
        expect(response.headers.get("set-cookie")).toContain("session=webflow");
        expect(french.headers.get("location")).toBe("/fr/webflow");
    });

    it("carries Webflow's refusal to a clean address", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/webflow/callback"
                ? json({ error: "No", code: "webflowRefused" }, 400)
                : undefined,
        );
        const response = await thrown(
            loader({ request: new Request("http://localhost/webflow?error=access_denied") }),
        );
        api.restore();
        expect(response.headers.get("location")).toBe("/webflow?refused=webflowRefused");
    });

    // /webflow is a localized page, so the root loads only "common" for it: the
    // page's own strings come from its loader, or its title and text throw and
    // every visit is a 500.
    it("loads the page's own strings, in the visitor's language", async () => {
        const api = mockApi((method, path) =>
            path === "/api/webflow/connection"
                ? json({ error: "Gone", code: "webflowExpired" }, 404)
                : undefined,
        );
        const english = await loader({ request: new Request("http://localhost/webflow") });
        const refused = await loader({
            request: new Request("http://localhost/fr/webflow?refused=webflowOneSite"),
        });
        api.restore();
        expect(english.messages.projects).toEqual(allMessages("en").projects);
        expect(refused.messages.projects).toEqual(allMessages("fr").projects);
    });

    it("reads the connection, and a refusal from the address", async () => {
        const api = mockApi((method, path) =>
            path === "/api/webflow/connection"
                ? json({ site: { name: "Acme Bakery" }, installedKey: KEY, linkEvents: true })
                : undefined,
        );
        const connected = await loader({
            request: new Request("http://localhost/webflow?change=1"),
        });
        const refused = await loader({
            request: new Request("http://localhost/webflow?refused=webflowOneSite"),
        });
        api.restore();
        expect(connected).toMatchObject({
            view: "connected",
            site: "Acme Bakery",
            installedKey: KEY,
            linkEvents: true,
            change: true,
        });
        expect(refused).toMatchObject({ view: "refused", code: "webflowOneSite" });
    });

    it("an expired connection says to open the app again", async () => {
        const api = mockApi((method, path) =>
            path === "/api/webflow/connection"
                ? json({ error: "Gone", code: "webflowExpired" }, 404)
                : undefined,
        );
        const state = await loader({ request: new Request("http://localhost/webflow") });
        api.restore();
        expect(state).toMatchObject({ view: "refused", code: "webflowExpired" });

        page({ state: state as WebflowState });
        expect(
            screen.getByRole("heading", { name: "Open the app again from Webflow" }),
        ).toBeTruthy();
        expect(screen.queryByLabelText("Write key")).toBeNull();
    });

    it("adds the key and says to publish", async () => {
        let sent: unknown;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/webflow/connection/install") {
                sent = JSON.parse(String(init?.body));
                return json({});
            }
            return undefined;
        });
        const result = await action({ request: post({ intent: "install", writeKey: KEY }) });
        api.restore();
        expect(sent).toEqual({ writeKey: KEY, linkEvents: false });
        expect(result.data).toEqual({ done: "added" });

        page({ done: "added" });
        expect(screen.getByRole("heading", { name: "Added to every page" })).toBeTruthy();
        expect(screen.getByText(/Publish your site in Webflow to start counting/)).toBeTruthy();
    });

    it("removes the script and says to publish", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/webflow/connection/remove" ? json({}) : undefined,
        );
        const result = await action({ request: post({ intent: "remove" }) });
        api.restore();
        expect(api.calls).toEqual(["POST /api/webflow/connection/remove"]);
        expect(result.data).toEqual({ done: "removed" });

        page({ done: "removed" });
        expect(screen.getByRole("heading", { name: "Removed from every page" })).toBeTruthy();
    });

    it("passes the API's refusal code back to the page", async () => {
        const api = mockApi(() => json({ error: "No", code: "webflowNotWebsite" }, 400));
        const result = await action({ request: post({ intent: "install", writeKey: KEY }) });
        api.restore();
        expect(result.data).toEqual({ code: "webflowNotWebsite" });
    });

    it("sends link clicks and downloads on when the box is ticked", async () => {
        let sent: unknown;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/webflow/connection/install") {
                sent = JSON.parse(String(init?.body));
                return json({});
            }
            return undefined;
        });
        await action({ request: post({ intent: "install", writeKey: KEY, linkEvents: "true" }) });
        api.restore();
        expect(sent).toEqual({ writeKey: KEY, linkEvents: true });
    });
});

describe("the Webflow page", () => {
    it("asks for the key, for the site Webflow named", () => {
        page();
        expect(
            screen.getByRole("heading", { name: "Add AnalyticsTrend to Acme Bakery" }),
        ).toBeTruthy();
        expect(screen.getByLabelText("Write key")).toBeRequired();
        expect(screen.getByRole("button", { name: "Add to every page" })).toBeTruthy();
        expect(
            screen.getByRole("checkbox", {
                name: "Count clicks on links to other sites, and file downloads",
            }),
        ).not.toBeChecked();
    });

    it("installed shows the key with Change and Remove", () => {
        page({ state: INSTALLED });
        expect(
            screen.getByRole("heading", { name: "AnalyticsTrend is on Acme Bakery" }),
        ).toBeTruthy();
        expect(screen.getByText(KEY)).toBeTruthy();
        expect(screen.getByRole("link", { name: "Change" })).toHaveAttribute(
            "href",
            "/webflow?change=1",
        );
        expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
        expect(screen.queryByLabelText("Write key")).toBeNull();
        expect(screen.queryByText(/link clicks/i)).toBeNull();
    });

    it("installed says when it counts link clicks and downloads", () => {
        page({ state: { ...INSTALLED, linkEvents: true } });
        expect(
            screen.getByText("It also counts clicks on links to other sites, and file downloads."),
        ).toBeTruthy();
    });

    it("Change asks for a key again, starting from the one installed and its choice", () => {
        const { unmount } = page({ state: { ...INSTALLED, change: true } });
        expect(screen.getByLabelText("Write key")).toHaveValue(KEY);
        expect(screen.getByRole("checkbox")).not.toBeChecked();
        unmount();
        page({ state: { ...INSTALLED, linkEvents: true, change: true } });
        expect(
            screen.getByRole("checkbox", {
                name: "Count clicks on links to other sites, and file downloads",
            }),
        ).toBeChecked();
    });

    it("shows each refusal in the viewer's language", () => {
        for (const locale of ["en", "fr"] as const) {
            const words = allMessages(locale).projects!;
            for (const code of WEBFLOW_CODES) {
                const message = words[`${code}Refusal`];
                // Each in the reader's language, and not the English one.
                if (locale === "fr")
                    expect(message).not.toBe(allMessages("en").projects![`${code}Refusal`]);
                const asked =
                    code === "webflowBadKey" ||
                    code === "webflowNotWebsite" ||
                    code === "webflowNoProject";
                const { unmount } = page(
                    asked ? { refusal: code } : { state: { view: "refused", code } },
                    locale,
                );
                expect(screen.getByText(message), `${locale} ${code}`).toBeTruthy();
                unmount();
            }
        }
        page({ refusal: "webflowBadKey" }, "fr");
        expect(screen.getByRole("alert").textContent).toMatch(/clé d’écriture/);
    });

    it("a refusal while adding keeps the form, and an expired one does not", () => {
        const { unmount } = page({ refusal: "webflowFailed" });
        expect(screen.getByRole("alert").textContent).toMatch(/Webflow didn’t take the change/);
        expect(screen.getByLabelText("Write key")).toBeTruthy();
        unmount();
        page({ refusal: "webflowExpired" });
        expect(
            screen.getByRole("heading", { name: "Open the app again from Webflow" }),
        ).toBeTruthy();
    });

    it("says when adding from Webflow is off", () => {
        page({ state: { view: "refused", code: "webflowOff" } });
        expect(
            screen.getByRole("heading", { name: "Adding from Webflow isn’t available" }),
        ).toBeTruthy();
        // Never the tag by hand: Webflow asks that no guide of ours have it pasted.
        expect(screen.queryByText(/[Pp]aste the tag/)).toBeNull();
    });

    it("links the Webflow guide and names the paid plan", () => {
        const states: Partial<Parameters<typeof WebflowPage>[0]>[] = [
            {},
            { state: INSTALLED },
            { done: "added" },
            { done: "removed" },
            { state: { view: "refused", code: "webflowExpired" } },
            { state: { view: "refused", code: "webflowOff" } },
            { state: { view: "refused", code: "webflowOneSite" } },
        ];
        for (const props of states) {
            const { unmount } = page(props);
            expect(screen.getByRole("link", { name: "Webflow install guide" })).toHaveAttribute(
                "href",
                "https://analyticstrend.com/docs/guide/install-webflow",
            );
            expect(screen.getByText(/paid site plan or a paid workspace plan/)).toBeTruthy();
            unmount();
        }
        page({}, "fr");
        expect(screen.getByRole("link", { name: /Webflow/ })).toHaveAttribute(
            "href",
            "https://analyticstrend.com/docs/fr/guide/install-webflow",
        );
    });

    it("has no accessibility violations in any view", async () => {
        const codes: WebflowCode[] = ["webflowExpired", "webflowOff", "webflowRate"];
        for (const props of [
            {},
            { state: INSTALLED },
            { done: "added" as const },
            { refusal: "webflowBadKey" as const },
            ...codes.map((code) => ({ state: { view: "refused" as const, code } })),
        ]) {
            const { container, unmount } = page(props);
            await expectNoAxeViolations(container);
            unmount();
        }
    });
});
