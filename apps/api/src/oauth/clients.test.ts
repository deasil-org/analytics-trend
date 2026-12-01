import { Writable } from "node:stream";
import { afterAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { allowedRedirect, registerClient, resolveClient } from "./clients.ts";

const lines: string[] = [];
const app = buildApp({
    fillGoal: async () => {},
    logStream: new Writable({
        write(chunk, _encoding, done) {
            lines.push(String(chunk));
            done();
        },
    }),
});
const created: string[] = [];

afterAll(async () => {
    await prisma.oAuthClient.deleteMany({ where: { id: { in: created } } });
    await app.close();
});

const DOC = "https://client.example.test/oauth/client.json";
const document = {
    client_id: DOC,
    client_name: "Example Client",
    redirect_uris: ["http://127.0.0.1:33418/callback"],
};

// Sent both ways, so the address counted is this one whatever TRUST_PROXY_HOPS says.
const from = (address: string) => ({
    remoteAddress: address,
    headers: { "x-forwarded-for": address },
});

async function register(payload: unknown, address: string) {
    const response = await app.inject({
        method: "POST",
        url: "/oauth/register",
        payload: payload as object,
        ...from(address),
    });
    if (response.statusCode === 201) created.push(response.json<{ client_id: string }>().client_id);
    return response;
}

describe("resolveClient", () => {
    it("accepts a metadata document that names itself and lists its redirect", async () => {
        const fetched: string[] = [];
        const client = await resolveClient(DOC, {
            fetch: async (url) => {
                fetched.push(url);
                return document;
            },
        });
        expect(fetched).toEqual([DOC]);
        expect(client).toEqual({
            clientId: DOC,
            name: "Example Client",
            redirectUris: ["http://127.0.0.1:33418/callback"],
        });
    });

    it("refuses a document whose client_id differs from its address", async () => {
        const answer = (body: unknown) => ({ fetch: async () => body });
        expect(
            await resolveClient(
                DOC,
                answer({ ...document, client_id: "https://elsewhere.example/client.json" }),
            ),
        ).toBeNull();
        expect(await resolveClient(DOC, answer({ ...document, client_id: undefined }))).toBeNull();
        // And one that is not a client at all.
        expect(await resolveClient(DOC, answer({ ...document, client_name: 7 }))).toBeNull();
        expect(await resolveClient(DOC, answer({ ...document, redirect_uris: [] }))).toBeNull();
        expect(
            await resolveClient(
                DOC,
                answer({ ...document, redirect_uris: "http://127.0.0.1/callback" }),
            ),
        ).toBeNull();
        expect(await resolveClient(DOC, answer(null))).toBeNull();
        expect(await resolveClient(DOC, answer([document]))).toBeNull();
    });

    it("looks up any other id as a registered client, and finds nothing for one it never gave", async () => {
        expect(await resolveClient("no-such-client")).toBeNull();
        expect(await resolveClient("http://client.example.test/client.json")).toBeNull();
    });
});

describe("POST /oauth/register", () => {
    it("registers a client and resolves it by the id it was given", async () => {
        const response = await register(
            {
                client_name: "Desktop Assistant",
                redirect_uris: ["http://localhost:6274/oauth/callback?k=secret-value"],
                token_endpoint_auth_method: "none",
            },
            "198.51.100.1",
        );
        expect(response.statusCode).toBe(201);
        const body = response.json<Record<string, unknown>>();
        expect(body).toEqual({
            client_id: expect.any(String),
            client_name: "Desktop Assistant",
            redirect_uris: ["http://localhost:6274/oauth/callback?k=secret-value"],
            token_endpoint_auth_method: "none",
            grant_types: ["authorization_code", "refresh_token"],
            response_types: ["code"],
        });
        expect(await resolveClient(body.client_id as string)).toEqual({
            clientId: body.client_id,
            name: "Desktop Assistant",
            redirectUris: ["http://localhost:6274/oauth/callback?k=secret-value"],
        });

        // Logged with its name and the redirect's host, and nothing of the rest of the address.
        const line = lines
            .map((text) => JSON.parse(text) as Record<string, unknown>)
            .find((entry) => entry.msg === "oauth client registered");
        expect(line).toMatchObject({
            clientName: "Desktop Assistant",
            redirectHosts: ["localhost:6274"],
        });
        expect(lines.join("")).not.toContain("secret-value");
        expect(lines.join("")).not.toContain("198.51.100.1");
    });

    it("refuses a redirect that is http to anywhere but this computer", async () => {
        const response = await register(
            { client_name: "Remote", redirect_uris: ["http://example.com/callback"] },
            "198.51.100.2",
        );
        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({
            error: "invalid_redirect_uri",
            error_description: expect.any(String),
        });

        expect(allowedRedirect("https://example.com/callback")).toBe(true);
        expect(allowedRedirect("http://localhost:3000/callback")).toBe(true);
        expect(allowedRedirect("http://127.0.0.1:3000/callback")).toBe(true);
        expect(allowedRedirect("http://[::1]:3000/callback")).toBe(true);
        expect(allowedRedirect("http://example.com/callback")).toBe(false);
        expect(allowedRedirect("http://localhost.example.com/callback")).toBe(false);
        expect(allowedRedirect("http://127.0.0.2/callback")).toBe(false);
        expect(allowedRedirect("https://example.com/callback#done")).toBe(false);
        expect(allowedRedirect("https://example.com/callback#")).toBe(false);
        expect(allowedRedirect("javascript:alert(1)")).toBe(false);
        expect(allowedRedirect("myapp://callback")).toBe(false);
        expect(allowedRedirect("not a url")).toBe(false);
    });

    // The answer adds code, state and iss, or error and error_description, to
    // the redirect's own query; one already there would arrive twice.
    it("refuses a redirect whose query already carries a parameter the answer adds", async () => {
        for (const name of ["code", "state", "iss", "error", "error_description"]) {
            const uri = `https://client.example/cb?from=at&${name}=x`;
            expect(allowedRedirect(uri), uri).toBe(false);
            const response = await register(
                { client_name: "Carrying", redirect_uris: ["https://client.example/cb", uri] },
                "198.51.100.5",
            );
            expect(response.statusCode).toBe(400);
            expect(response.json()).toEqual({
                error: "invalid_redirect_uri",
                error_description: expect.any(String),
            });
        }
        // A name that only starts like one, or the same word as a value, is the client's own.
        expect(allowedRedirect("https://client.example/cb?from=at")).toBe(true);
        expect(allowedRedirect("https://client.example/cb?states=1&next=code")).toBe(true);
    });

    // RFC 7591 §3.2.1: the server may register other metadata than was asked
    // for, and answers with what it registered.
    it("registers a client that asks for a secret as a public one", async () => {
        for (const [index, method] of ["client_secret_post", "client_secret_basic"].entries()) {
            const response = await register(
                {
                    client_name: "Asks For A Secret",
                    redirect_uris: ["https://client.example/cb"],
                    token_endpoint_auth_method: method,
                },
                `198.51.100.${10 + index}`,
            );
            expect(response.statusCode, method).toBe(201);
            expect(response.json<Record<string, unknown>>().token_endpoint_auth_method).toBe(
                "none",
            );
            expect(response.json<Record<string, unknown>>()).not.toHaveProperty("client_secret");
        }
    });

    it("refuses a name or redirects out of bounds", async () => {
        const valid = { client_name: "Fine", redirect_uris: ["https://client.example/cb"] };
        const cases: [unknown, string][] = [
            [{ ...valid, client_name: "" }, "invalid_client_metadata"],
            [{ ...valid, client_name: "   " }, "invalid_client_metadata"],
            [{ ...valid, client_name: "x".repeat(101) }, "invalid_client_metadata"],
            // Bidirectional marks, overrides and isolates, and invisible ones.
            ...[
                "\u200e",
                "\u200f",
                "\u202a",
                "\u202e",
                "\u2066",
                "\u2069",
                "\u061c",
                "\u200b",
                "\ufeff",
            ].map((mark): [unknown, string] => [
                { ...valid, client_name: `Evil${mark}gnp.exe` },
                "invalid_client_metadata",
            ]),
            [{ ...valid, client_name: "Two\nlines" }, "invalid_client_metadata"],
            [{ redirect_uris: valid.redirect_uris }, "invalid_client_metadata"],
            [{ ...valid, redirect_uris: [] }, "invalid_redirect_uri"],
            [
                {
                    ...valid,
                    redirect_uris: Array.from(
                        { length: 11 },
                        (_, i) => `https://client.example/cb${i}`,
                    ),
                },
                "invalid_redirect_uri",
            ],
            [{ ...valid, redirect_uris: [42] }, "invalid_redirect_uri"],
            [{ ...valid, redirect_uris: "https://client.example/cb" }, "invalid_redirect_uri"],
            [
                { ...valid, redirect_uris: [`https://client.example/${"x".repeat(2_048)}`] },
                "invalid_redirect_uri",
            ],
            [null, "invalid_client_metadata"],
            ["text", "invalid_client_metadata"],
        ];
        for (const [body, error] of cases) {
            const result = await registerClient(body);
            expect(result, JSON.stringify(body)).toMatchObject({ ok: false, error });
        }
        const fits = await registerClient({
            ...valid,
            client_name: "x".repeat(100),
            redirect_uris: Array.from({ length: 10 }, (_, i) => `https://client.example/cb${i}`),
        });
        expect(fits.ok).toBe(true);
        if (fits.ok) created.push(fits.client.clientId);
    });

    // A refused body still counts, so the limits are reached without creating
    // hundreds of clients.
    it("limits registration to 300 an hour per address", async () => {
        const body = { client_name: "Repeated", redirect_uris: ["https://client.example/cb"] };
        for (let i = 0; i < 300; i += 1) {
            expect((await register({}, "198.51.100.3")).statusCode).toBe(400);
        }
        const refused = await register(body, "198.51.100.3");
        expect(refused.statusCode).toBe(429);
        expect(Number(refused.headers["retry-after"])).toBeGreaterThan(3_500);
        expect(Number(refused.headers["retry-after"])).toBeLessThanOrEqual(3_600);
        // Another address is counted on its own.
        expect((await register(body, "198.51.100.4")).statusCode).toBe(201);
    });

    it("limits registration to 2,000 an hour from all addresses together", async () => {
        // Two hours on, so what the tests above registered is out of the window.
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
        try {
            for (let i = 0; i < 2_000; i += 1) {
                expect((await register({}, `203.0.113.${i % 10}`)).statusCode).toBe(400);
            }
            const refused = await register(
                { client_name: "One more", redirect_uris: ["https://client.example/cb"] },
                "203.0.113.200",
            );
            expect(refused.statusCode).toBe(429);
            expect(Number(refused.headers["retry-after"])).toBeGreaterThan(3_500);
            expect(refused.json()).toEqual({
                error: "too_many_requests",
                error_description: expect.any(String),
            });
        } finally {
            vi.useRealTimers();
        }
    });
});
