import { Writable } from "node:stream";
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { logPath } from "./logging.ts";

// The promise is that a visitor's address is used for a country and goes no
// further. A request log that records it breaks that as surely as a column
// would, and so does one that records a credential from a URL.
const VISITOR = "198.51.100.23";
const FORWARDED = "203.0.113.77";
const TOKEN = "Zx9_abcDEFghiJKLmnoPQRstuVWXyz0123456789ab";
const CHROME =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36";

const lines: string[] = [];
const stream = new Writable({
    write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
    },
});
const app = buildApp({ sendMail: async () => "sent" as const, logStream: stream });

afterAll(async () => {
    await app.close();
});

describe("request logs", () => {
    it("never record the visitor's address, their User-Agent, or a token from the URL", async () => {
        const headers = { "x-forwarded-for": FORWARDED, "user-agent": CHROME };
        await app.inject({
            method: "GET",
            url: `/api/invitations/${TOKEN}`,
            headers,
            remoteAddress: VISITOR,
        });
        await app.inject({
            method: "POST",
            url: "/v1/collect?utm_source=x&token=secret-value",
            headers,
            remoteAddress: VISITOR,
            payload: {},
        });
        await app.inject({
            method: "GET",
            url: `/nowhere/${TOKEN}?token=secret-value`,
            headers,
            remoteAddress: VISITOR,
        });
        const log = lines.join("");

        // Requests are still logged, by route: the log keeps its use.
        expect(log).toContain("/api/invitations/:token");
        expect(log).toContain("/v1/collect");
        for (const secret of [VISITOR, FORWARDED, TOKEN, "secret-value", "Chrome/129"]) {
            expect(log).not.toContain(secret);
        }
    });
});

describe("logPath", () => {
    it("drops the query and masks opaque segments", () => {
        expect(logPath(`/invitations/${TOKEN}?a=1`)).toBe("/invitations/:id");
        expect(logPath("/projects/cm8x2k1ab0001xyz7qrs3t9vw/sources")).toBe(
            "/projects/:id/sources",
        );
        expect(logPath("/pricing")).toBe("/pricing");
    });

    it("masks an opaque segment that carries a suffix, such as React Router's .data", () => {
        expect(logPath(`/invitations/${TOKEN}.data`)).toBe("/invitations/:id.data");
    });
});
