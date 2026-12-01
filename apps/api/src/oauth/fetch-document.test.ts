import { createServer, type Server } from "node:https";
import type { AddressInfo, LookupFunction } from "node:net";
import tls from "node:tls";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
    DOCUMENT_TIMEOUT_MS,
    blockedAddress,
    createDocumentCache,
    fetchDocument,
} from "./fetch-document.ts";

// A certificate for client.example.test, made for these tests alone and valid
// for a hundred years. Its key guards nothing: a test fixture, not a secret,
// marked as one for secret scanners on the line that ends it (gitleaks reads
// gitleaks:allow there; the repository has no scanner configuration to list
// it in instead).
const CERT = `-----BEGIN CERTIFICATE-----
MIIBszCCAVmgAwIBAgIUDSwSxT4CDQY9NBHzH045DRvx8oUwCgYIKoZIzj0EAwIw
HjEcMBoGA1UEAwwTY2xpZW50LmV4YW1wbGUudGVzdDAgFw0yNjExMDcwMDQyNTFa
GA8yMTI2MTAxNDAwNDI1MVowHjEcMBoGA1UEAwwTY2xpZW50LmV4YW1wbGUudGVz
dDBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABHmEg+MFVeBeHRu69RLK5scbHHHI
HlbdIyuCLFZkFcjpYhV7MhV0OafGzauMf63o5shK98galmGTP1lYqsiwf7ujczBx
MB0GA1UdDgQWBBQeE1lDoxTZgMHV1qlmglnV8sh6MTAfBgNVHSMEGDAWgBQeE1lD
oxTZgMHV1qlmglnV8sh6MTAPBgNVHRMBAf8EBTADAQH/MB4GA1UdEQQXMBWCE2Ns
aWVudC5leGFtcGxlLnRlc3QwCgYIKoZIzj0EAwIDSAAwRQIgDE99vvP9BqkRBMVz
qzISeBYZNrUIFylSDSVrbJtzf1ICIQDm/918G6HvZ9vptnya6iCJQi4O9D7e+KP+
k+6t04hDiA==
-----END CERTIFICATE-----`;
const KEY = `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgM2XiFGra6/VCk8o9
T1+eYGbJRyiLi0R33DdSIjNU7+uhRANCAAR5hIPjBVXgXh0buvUSyubHGxxxyB5W
3SMrgixWZBXI6WIVezIVdDmnxs2rjH+t6ObISvfIGpZhkz9ZWKrIsH+7
-----END PRIVATE KEY-----`; // gitleaks:allow (test fixture, guards nothing)

const PUBLIC = "93.184.216.34";

describe("blockedAddress", () => {
    it.each([
        "127.0.0.1",
        "10.1.2.3",
        "172.20.0.1",
        "192.168.1.1",
        "169.254.169.254",
        "100.64.0.1",
        "::1",
        "fe80::1",
        "fd00::1",
        "::ffff:127.0.0.1",
        "0.0.0.0",
    ])("refuses %s", (ip) => {
        expect(blockedAddress(ip)).toBe(true);
    });

    it.each([
        "::",
        "::ffff:10.0.0.1",
        "::ffff:169.254.169.254",
        "::ffff:100.64.0.1",
        "::ffff:7f00:1",
        "fc00::1",
        "127.255.0.9",
        "0.1.2.3",
        "not an address",
        // Prefixes that carry an IPv4 address inside: IPv4-compatible (::/96),
        // SIIT (::ffff:0:0:0/96), local-use NAT64 (64:ff9b:1::/48) and Teredo (2001::/32).
        "::7f00:1",
        "::a00:1",
        "::ffff:0:7f00:1",
        "64:ff9b:1::a00:1",
        "2001::1",
        "2001:0:4136:e378:8000:63bf:3fff:fdd2",
    ])("refuses %s too", (ip) => {
        expect(blockedAddress(ip)).toBe(true);
    });

    it("allows a public address", () => {
        expect(blockedAddress(PUBLIC)).toBe(false);
        expect(blockedAddress("2606:2800:220:1:248:1893:25c8:1946")).toBe(false);
        expect(blockedAddress("172.32.0.1")).toBe(false);
    });
});

// A local HTTPS server stands in for the client's. The lookup stub answers a
// public address, which passes the check; the network is then simulated by
// sending what was resolved to that address to the local server instead, and
// trusting the test certificate, so the check runs on the answer it would see.
let server: Server;
let port = 0;
let requests = 0;
let connects = 0;
type Handler = (url: string, response: import("node:http").ServerResponse) => void;
const routes = new Map<string, Handler>();

const answers =
    (address: string | string[]): LookupFunction =>
    (_hostname, options, callback) => {
        const all = (Array.isArray(address) ? address : [address]).map((entry) => ({
            address: entry,
            family: entry.includes(":") ? 6 : 4,
        }));
        if (options.all) callback(null, all);
        else callback(null, all[0]!.address, all[0]!.family);
    };

const url = (path: string) => `https://client.example.test:${port}${path}`;
const json =
    (body: unknown, headers: Record<string, string> = {}): Handler =>
    (_url, response) => {
        response.writeHead(200, { "content-type": "application/json", ...headers });
        response.end(JSON.stringify(body));
    };

beforeAll(async () => {
    server = createServer({ cert: CERT, key: KEY }, (request, response) => {
        requests += 1;
        const handler = routes.get(request.url ?? "");
        if (handler) handler(request.url ?? "", response);
        else response.writeHead(404).end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;

    const connect = tls.connect.bind(tls);
    vi.spyOn(tls, "connect").mockImplementation(((options: tls.ConnectionOptions) => {
        connects += 1;
        const lookup = options.lookup;
        return connect({
            ...options,
            ca: CERT,
            lookup: lookup
                ? (hostname, lookupOptions, callback) =>
                      lookup(hostname, lookupOptions, (error, address, family) => {
                          const local = (entry: string) => (entry === PUBLIC ? "127.0.0.1" : entry);
                          if (Array.isArray(address))
                              callback(
                                  error,
                                  address.map((entry) => ({
                                      ...entry,
                                      address: local(entry.address),
                                  })),
                              );
                          else callback(error, local(address), family);
                      })
                : undefined,
        });
    }) as typeof tls.connect);
});

afterEach(() => {
    routes.clear();
});

afterAll(async () => {
    vi.restoreAllMocks();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("fetchDocument", () => {
    it("fetches a small JSON document from a public address", async () => {
        routes.set("/client.json", json({ client_id: "x" }));
        expect(await fetchDocument(url("/client.json"), { lookup: answers(PUBLIC) })).toEqual({
            client_id: "x",
        });
    });

    it("refuses http, a redirect, and a document over 10 kB", async () => {
        // JSON itself, so that only its being a redirect refuses it.
        routes.set("/moved", (_url, response) =>
            response
                .writeHead(302, {
                    location: url("/client.json"),
                    "content-type": "application/json",
                })
                .end('{"client_id":"x"}'),
        );
        routes.set("/client.json", json({ client_id: "x" }));
        routes.set("/large", json({ padding: "x".repeat(10_240) }));
        routes.set("/streamed", (_url, response) => {
            // No content-length to trust: the limit counts what arrives.
            response.writeHead(200, { "content-type": "application/json" });
            response.write(`{"padding":"${"x".repeat(6_000)}`);
            response.end(`${"x".repeat(6_000)}"}`);
        });
        routes.set("/exactly", json({ padding: "x".repeat(10_240 - '{"padding":""}'.length) }));
        const lookup = answers(PUBLIC);

        expect(
            await fetchDocument(`http://client.example.test:${port}/client.json`, { lookup }),
        ).toBeNull();
        expect(await fetchDocument(url("/moved"), { lookup })).toBeNull();
        expect(await fetchDocument(url("/large"), { lookup })).toBeNull();
        expect(await fetchDocument(url("/streamed"), { lookup })).toBeNull();
        // At the limit itself it is still read.
        expect(await fetchDocument(url("/exactly"), { lookup })).not.toBeNull();
    });

    it("refuses an address that resolves to a private one, even among public ones", async () => {
        routes.set("/client.json", json({ client_id: "x" }));
        const before = requests;
        expect(
            await fetchDocument(url("/client.json"), { lookup: answers("10.0.0.5") }),
        ).toBeNull();
        expect(
            await fetchDocument(url("/client.json"), {
                lookup: answers([PUBLIC, "169.254.169.254"]),
            }),
        ).toBeNull();
        expect(
            await fetchDocument(url("/client.json"), { lookup: answers("::ffff:127.0.0.1") }),
        ).toBeNull();
        expect(requests).toBe(before);
    });

    it("refuses a URL whose host is a private address written out, before connecting", async () => {
        // An address as the host is connected to without a lookup, so the check
        // has to happen before: no connection is even attempted.
        const before = connects;
        expect(await fetchDocument(`https://127.0.0.1:${port}/client.json`)).toBeNull();
        expect(await fetchDocument(`https://[::1]:${port}/client.json`)).toBeNull();
        expect(await fetchDocument(`https://[::ffff:127.0.0.1]:${port}/client.json`)).toBeNull();
        expect(await fetchDocument("https://169.254.169.254/latest/meta-data")).toBeNull();
        expect(connects).toBe(before);
    });

    it("refuses what is not JSON, an error status, and a lookup that fails, without throwing", async () => {
        // Valid JSON, but not served as JSON.
        routes.set("/page", (_url, response) =>
            response.writeHead(200, { "content-type": "text/plain" }).end('{"client_id":"x"}'),
        );
        routes.set("/broken", (_url, response) =>
            response.writeHead(200, { "content-type": "application/json" }).end("{not json"),
        );
        routes.set("/missing", (_url, response) =>
            response.writeHead(404, { "content-type": "application/json" }).end("{}"),
        );
        const lookup = answers(PUBLIC);
        const failing: LookupFunction = (_hostname, _options, callback) =>
            callback(Object.assign(new Error("ENOTFOUND"), { code: "ENOTFOUND" }), "", 4);

        expect(await fetchDocument(url("/page"), { lookup })).toBeNull();
        expect(await fetchDocument(url("/broken"), { lookup })).toBeNull();
        expect(await fetchDocument(url("/missing"), { lookup })).toBeNull();
        expect(await fetchDocument(url("/client.json"), { lookup: failing })).toBeNull();
        expect(await fetchDocument("not a url")).toBeNull();
    });

    it("gives up at its deadline, 5 seconds, counting a body that is slow to arrive", async () => {
        expect(DOCUMENT_TIMEOUT_MS).toBe(5_000);
        let started = false;
        routes.set("/slow", (_url, response) => {
            response.writeHead(200, { "content-type": "application/json" });
            response.write('{"client_id":');
            started = true;
            // Never finished.
        });
        // The deadline shortened, so the test does not wait out the real one,
        // though long enough for the answer to have begun.
        const before = Date.now();
        expect(
            await fetchDocument(url("/slow"), { lookup: answers(PUBLIC), timeoutMs: 250 }),
        ).toBeNull();
        const took = Date.now() - before;
        expect(started).toBe(true);
        expect(took).toBeGreaterThanOrEqual(240);
        expect(took).toBeLessThan(2_000);
    });

    it("caches for max-age, at most a day, and not at all for no-store or no header", async () => {
        let time = 1_000_000;
        const now = () => time;
        const lookup = answers(PUBLIC);
        routes.set("/cached", json({ n: 1 }, { "cache-control": "public, max-age=60" }));
        routes.set("/long", json({ n: 2 }, { "cache-control": "max-age=31536000" }));
        routes.set("/no-store", json({ n: 3 }, { "cache-control": "no-store, max-age=60" }));
        routes.set("/plain", json({ n: 4 }));

        const count = async (path: string) => {
            const before = requests;
            await fetchDocument(url(path), { lookup, now });
            return requests - before;
        };

        expect(await count("/cached")).toBe(1);
        expect(await count("/cached")).toBe(0);
        time += 61_000;
        expect(await count("/cached")).toBe(1);

        expect(await count("/long")).toBe(1);
        time += 24 * 60 * 60 * 1000 - 1;
        expect(await count("/long")).toBe(0);
        time += 2;
        expect(await count("/long")).toBe(1);

        expect(await count("/no-store")).toBe(1);
        expect(await count("/no-store")).toBe(1);
        expect(await count("/plain")).toBe(1);
        expect(await count("/plain")).toBe(1);
    });
});

describe("createDocumentCache", () => {
    it("holds a bounded number of documents, dropping the oldest first", () => {
        const cache = createDocumentCache(3);
        for (const key of ["a", "b", "c", "d"]) cache.set(key, key, 1_000, 0);
        expect(cache.size()).toBe(3);
        expect(cache.get("a", 0)).toBeUndefined();
        expect(cache.get("d", 0)).toBe("d");
    });

    it("forgets what has expired before dropping what has not", () => {
        const cache = createDocumentCache(2);
        cache.set("a", "a", 10_000, 0);
        cache.set("b", "b", 100, 0);
        cache.set("c", "c", 10_000, 500);
        expect(cache.get("a", 500)).toBe("a");
        expect(cache.get("b", 500)).toBeUndefined();
        expect(cache.get("c", 500)).toBe("c");
    });
});
