// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SITE, accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import { action } from "./import.tsx";

// The Plausible upload, in Node as the server runs it: the
// browser-like test environment swaps the File class, which Node's own
// multipart reader then refuses.

describe("the Plausible upload", () => {
    it("forwards the export as its bytes, then opens the page saying it started", async () => {
        let sent: { type: string | null; size: number; url: string } | null = null;
        const api = mockApi((method, path, init) => {
            if (
                method === "POST" &&
                path.startsWith(`/api/projects/${SITE.id}/imports/plausible`)
            ) {
                sent = {
                    type: new Headers(init?.headers).get("content-type"),
                    size: (init!.body as Uint8Array).byteLength,
                    url: path,
                };
                return json({ id: "p1", hostnames: [] });
            }
            return accountRoutes(method, path);
        });
        const form = new FormData();
        form.set("intent", "plausible");
        form.set("firstDay", "2023-01-01");
        form.set("replace", "true");
        form.set(
            "file",
            new File([new Uint8Array([80, 75, 3, 4])], "export.zip", { type: "application/zip" }),
        );
        const request = new Request(`http://localhost/projects/${SITE.id}/import`, {
            method: "POST",
            body: form,
        });
        const result = (await action({ request, params: { projectId: SITE.id } })) as Response;
        api.restore();
        expect(sent).toEqual({
            type: "application/zip",
            size: 4,
            url: `/api/projects/${SITE.id}/imports/plausible?firstDay=2023-01-01&replace=true`,
        });
        expect(result.headers.get("location")).toBe(`/projects/${SITE.id}/import?started=1`);
    });

    it("refuses a file over 50 MB before reading or sending it", async () => {
        let sent = false;
        const api = mockApi((method, path) => {
            if (method === "POST" && path.includes("/imports/plausible")) sent = true;
            return accountRoutes(method, path);
        });
        const form = new FormData();
        form.set("intent", "plausible");
        form.set(
            "file",
            new File([new Uint8Array(50 * 1024 * 1024 + 1)], "export.zip", {
                type: "application/zip",
            }),
        );
        const request = new Request(`http://localhost/projects/${SITE.id}/import`, {
            method: "POST",
            body: form,
        });
        const result = await action({ request, params: { projectId: SITE.id } });
        api.restore();
        expect(sent).toBe(false);
        expect(result).toEqual({ error: expect.stringMatching(/larger than 50 MB/) });
    });
});
