import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { MAX_BODY_BYTES, declaredTooLarge, limitBody } from "./body-limit.server.ts";

// The dashboard hands each body to React Router unread, and request.formData()
// reads it whole into memory. Without a limit, one huge form post, signed in
// or not, fills the server's memory. The largest real body is a 50 MB import.

const chunks = (count: number, size: number) =>
    Readable.from(Array.from({ length: count }, () => Buffer.alloc(size, 97)));

describe("the dashboard's body limit", () => {
    it("sits just above the largest real upload, a 50 MB import", () => {
        expect(MAX_BODY_BYTES).toBe(55 * 1024 * 1024);
    });

    it("refuses a body whose declared length is over the limit, before reading it", () => {
        expect(declaredTooLarge({ "content-length": String(MAX_BODY_BYTES + 1) })).toBe(true);
        expect(declaredTooLarge({ "content-length": String(MAX_BODY_BYTES) })).toBe(false);
        expect(declaredTooLarge({ "content-length": "1024" })).toBe(false);
        expect(declaredTooLarge({})).toBe(false);
    });

    it("passes a body under the limit through whole", async () => {
        const body = await new Response(
            Readable.toWeb(limitBody(chunks(4, 256), 2048)) as ReadableStream,
        ).text();
        expect(body).toHaveLength(1024);
    });

    // A chunked body declares no length, so the count is kept as it arrives.
    it("stops a body that grows past the limit as it arrives", async () => {
        const read = new Response(
            Readable.toWeb(limitBody(chunks(10, 256), 1024)) as ReadableStream,
        ).text();
        await expect(read).rejects.toThrow();
    });
});
