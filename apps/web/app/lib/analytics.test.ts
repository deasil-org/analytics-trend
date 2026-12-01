import { describe, expect, it, vi } from "vitest";
import {
    isSiteEvent,
    isTrackedHost,
    maskPath,
    previousPath,
    sendSiteEvent,
    SITE_EVENTS,
} from "./analytics.ts";

describe("maskPath", () => {
    it("replaces an invitation's token with the parameter's name", () => {
        // The token is a credential: it must never be stored anywhere but as a
        // hash, and an analytics row is not a hash.
        expect(maskPath("/invitations/Zx9_abc-DEF", { token: "Zx9_abc-DEF" })).toBe(
            "/invitations/:token",
        );
    });

    it("replaces a project's id, keeping the rest of the path", () => {
        // An id would tie an anonymous visitor to one customer's project.
        expect(maskPath("/projects/cmabc123/sources", { projectId: "cmabc123" })).toBe(
            "/projects/:projectId/sources",
        );
    });

    it("leaves a path with no parameters alone", () => {
        expect(maskPath("/pricing", {})).toBe("/pricing");
        expect(maskPath("/projects/new", {})).toBe("/projects/new");
    });

    it("compares against the decoded segment", () => {
        expect(maskPath("/projects/a%20b", { projectId: "a b" })).toBe("/projects/:projectId");
    });

    it("does not count the operator screen", () => {
        expect(maskPath("/admin", {})).toBeNull();
    });
});

describe("isTrackedHost", () => {
    it("counts only the real site, never development or a self-hosted copy", () => {
        expect(isTrackedHost("analyticstrend.com")).toBe(true);
        expect(isTrackedHost("localhost")).toBe(false);
        expect(isTrackedHost("analytics.example.org")).toBe(false);
    });
});

describe("previousPath", () => {
    const origin = "https://analyticstrend.com";

    it("is the last page this document counted", () => {
        expect(
            previousPath({
                last: "/pricing",
                stored: "/docs/",
                referrer: `${origin}/docs/`,
                origin,
            }),
        ).toBe("/pricing");
    });

    it("is the tab's last counted page when a new document was opened from this site", () => {
        expect(
            previousPath({
                stored: "/invitations/:token",
                referrer: `${origin}/invitations/secret`,
                origin,
            }),
        ).toBe("/invitations/:token");
    });

    it("is nothing when the visit came from elsewhere, whatever the tab saw before", () => {
        expect(
            previousPath({ stored: "/pricing", referrer: "https://news.example/", origin }),
        ).toBeUndefined();
        expect(previousPath({ stored: "/pricing", referrer: "", origin })).toBeUndefined();
    });

    it("never falls back to the referrer's own path", () => {
        expect(
            previousPath({ stored: null, referrer: `${origin}/invitations/secret`, origin }),
        ).toBeUndefined();
    });
});

describe("sendSiteEvent", () => {
    const client = () => ({ track: vi.fn() });

    it("sends a listed event with its props and the masked path it was given", () => {
        const c = client();
        expect(
            sendSiteEvent(
                c,
                "analyticstrend.com",
                "/projects/:projectId/setup",
                "install_code_copied",
                { kind: "web", what: "key" },
            ),
        ).toBe(true);
        expect(c.track).toHaveBeenCalledWith("install_code_copied", {
            kind: "web",
            what: "key",
            $path: "/projects/:projectId/setup",
        });
    });

    it("sends nothing off the real site", () => {
        const c = client();
        expect(sendSiteEvent(c, "localhost", "/", "signed_up", {})).toBe(false);
        expect(c.track).not.toHaveBeenCalled();
    });

    it("sends nothing for an event or a value the registry does not list", () => {
        const c = client();
        expect(sendSiteEvent(c, "analyticstrend.com", "/", "signed_out", {})).toBe(false);
        expect(
            sendSiteEvent(c, "analyticstrend.com", "/", "project_created", { kind: "game" }),
        ).toBe(false);
        expect(sendSiteEvent(c, "analyticstrend.com", "/", "signed_up", { email: "a@b.c" })).toBe(
            false,
        );
        expect(c.track).not.toHaveBeenCalled();
    });
});

describe("SITE_EVENTS", () => {
    it("names every event in the naming guide's form", () => {
        for (const name of Object.keys(SITE_EVENTS)) expect(name).toMatch(/^[a-z0-9_]{1,64}$/);
    });

    it("takes an app as a kind of project", () => {
        expect(isSiteEvent("install_code_copied", { kind: "app", what: "code" })).toBe(true);
        expect(isSiteEvent("project_created", { kind: "app" })).toBe(true);
    });

    it("refuses a missing property", () => {
        expect(isSiteEvent("project_created", {})).toBe(false);
        expect(isSiteEvent("project_created", { kind: "extension" })).toBe(true);
    });
});
