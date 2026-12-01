import { lookup as systemLookup } from "node:dns";
import type { LookupAddress } from "node:dns";
import type { ClientRequest, IncomingMessage } from "node:http";
import { request } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

// A client's metadata document lives at an address a stranger chose, and our
// server is the one that fetches it. Left unguarded
// that is a way to make us call our own network: the cloud's metadata service,
// the database, anything listening on loopback. So it is fetched over HTTPS
// only, from a public address only, briefly, small, and without following a
// redirect anywhere else.

export const DOCUMENT_TIMEOUT_MS = 5_000;
const MAX_BYTES = 10_240;
const MAX_CACHE_SECONDS = 24 * 60 * 60;
// Each distinct client_id is a distinct URL, and anyone can make up more of
// them, so the cache holds at most this many documents.
const CACHE_ENTRIES = 500;

const blocked = new BlockList();
for (const [network, prefix] of [
    ["0.0.0.0", 8], // "this network"
    ["10.0.0.0", 8], // private
    ["100.64.0.0", 10], // carrier-grade NAT
    ["127.0.0.0", 8], // loopback
    ["169.254.0.0", 16], // link-local, where cloud metadata services answer
    ["172.16.0.0", 12], // private
    ["192.0.0.0", 24], // protocol assignments
    ["192.168.0.0", 16], // private
    ["198.18.0.0", 15], // benchmarking
    ["224.0.0.0", 4], // multicast
    ["240.0.0.0", 4], // reserved, and the broadcast address
] as const) {
    blocked.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
    ["fe80::", 10], // link-local
    ["fc00::", 7], // unique local
    ["ff00::", 8], // multicast
    // Prefixes that carry an IPv4 address inside, which could be a private one.
    ["::", 96], // IPv4-compatible, the unspecified address and loopback among them
    ["::ffff:0:0:0", 96], // IPv4-translated (SIIT)
    ["64:ff9b::", 96], // NAT64
    ["64:ff9b:1::", 48], // NAT64, for local use
    ["2001::", 32], // Teredo
    ["2002::", 16], // 6to4
] as const) {
    blocked.addSubnet(network, prefix, "ipv6");
}

/**
 * Whether an address is one our server must not connect to on a stranger's
 * behalf. BlockList matches an IPv4-mapped IPv6 address (::ffff:127.0.0.1)
 * against the IPv4 rules, so those are refused too. Anything that is not an
 * address at all is refused.
 */
export function blockedAddress(ip: string): boolean {
    const family = isIP(ip);
    if (family === 0) return true;
    return blocked.check(ip, family === 4 ? "ipv4" : "ipv6");
}

/**
 * A resolver that refuses a host when any address it resolves to is blocked.
 * Given to the request itself, so the addresses checked are the ones the
 * socket then connects to: resolving once to check and again to connect
 * would let a name answer a public address first and a private one second.
 */
function guardedLookup(resolve: LookupFunction): LookupFunction {
    return (hostname, options, callback) => {
        resolve(hostname, { ...options, all: true }, (error, found) => {
            if (error) return callback(error, "", 4);
            const addresses: LookupAddress[] = Array.isArray(found)
                ? found
                : [{ address: found, family: isIP(found) }];
            if (
                addresses.length === 0 ||
                addresses.some(({ address }) => blockedAddress(address))
            ) {
                return callback(
                    Object.assign(new Error("Refused: not a public address"), {
                        code: "EADDRBLOCKED",
                    }),
                    "",
                    4,
                );
            }
            if (options.all) return callback(null, addresses);
            return callback(null, addresses[0]!.address, addresses[0]!.family);
        });
    };
}

export function createDocumentCache(limit: number) {
    const entries = new Map<string, { value: unknown; expires: number }>();
    return {
        get(key: string, now: number): unknown {
            const entry = entries.get(key);
            if (!entry) return undefined;
            if (entry.expires <= now) {
                entries.delete(key);
                return undefined;
            }
            return entry.value;
        },
        set(key: string, value: unknown, ttlMs: number, now: number) {
            entries.delete(key);
            if (entries.size >= limit) {
                for (const [held, entry] of entries) if (entry.expires <= now) entries.delete(held);
            }
            // A Map iterates in insertion order, so the first key is the oldest.
            while (entries.size >= limit) entries.delete(entries.keys().next().value!);
            entries.set(key, { value, expires: now + ttlMs });
        },
        size: () => entries.size,
    };
}

const cache = createDocumentCache(CACHE_ENTRIES);

/** How long a response may be kept, in seconds, from its Cache-Control. */
function cacheSeconds(header: string | undefined): number {
    if (!header) return 0;
    const directives = header
        .toLowerCase()
        .split(",")
        .map((part) => part.trim());
    if (
        directives.some(
            (directive) =>
                directive === "no-store" || directive === "no-cache" || directive === "private",
        )
    )
        return 0;
    const maxAge = directives.find((directive) => directive.startsWith("max-age="));
    const seconds = maxAge ? Number(maxAge.slice("max-age=".length)) : 0;
    return Number.isInteger(seconds) && seconds > 0 ? Math.min(seconds, MAX_CACHE_SECONDS) : 0;
}

const isJson = (contentType: string | undefined) =>
    /^application\/(?:[\w.-]+\+)?json$/i.test((contentType ?? "").split(";")[0]!.trim());

/**
 * The JSON document at an HTTPS address, or null for anything else: an
 * address that is not public, a redirect, an error status, something not JSON,
 * more than 10 kB, or no answer within 5 seconds. It never throws. A test
 * may shorten the deadline; nothing else does.
 */
export async function fetchDocument(
    url: string,
    options: { lookup?: LookupFunction; now?: () => number; timeoutMs?: number } = {},
): Promise<unknown | null> {
    const now = options.now ?? Date.now;
    let target: URL;
    try {
        target = new URL(url);
    } catch {
        return null;
    }
    if (target.protocol !== "https:") return null;
    // A host written as an address is connected to without a lookup, so it is
    // checked here instead.
    const literal = target.hostname.replace(/^\[|\]$/g, "");
    if (isIP(literal) !== 0 && blockedAddress(literal)) return null;

    const key = target.href;
    const cached = cache.get(key, now());
    if (cached !== undefined) return structuredClone(cached);

    const fetched = await new Promise<{ value: unknown; ttl: number } | null>((resolve) => {
        let settled = false;
        let outgoing: ClientRequest | undefined;
        const finish = (result: { value: unknown; ttl: number } | null) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            outgoing?.destroy();
            resolve(result);
        };
        // One deadline for all of it: resolving, connecting, the headers and the
        // body, so a server that answers slowly a byte at a time is cut off too.
        const timer = setTimeout(() => finish(null), options.timeoutMs ?? DOCUMENT_TIMEOUT_MS);

        const read = (response: IncomingMessage) => {
            const status = response.statusCode ?? 0;
            if (status < 200 || status >= 300 || !isJson(response.headers["content-type"]))
                return finish(null);
            const ttl = cacheSeconds(response.headers["cache-control"]) * 1000;
            const chunks: Buffer[] = [];
            let received = 0;
            response.on("data", (chunk: Buffer) => {
                // Counted as it arrives: a content-length is the sender's claim.
                received += chunk.length;
                if (received > MAX_BYTES) return finish(null);
                chunks.push(chunk);
            });
            response.on("end", () => {
                try {
                    finish({
                        value: JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown,
                        ttl,
                    });
                } catch {
                    finish(null);
                }
            });
            response.on("error", () => finish(null));
            // After "end" this does nothing; before it, the body was cut short.
            response.on("close", () => finish(null));
        };

        try {
            outgoing = request(
                target,
                {
                    method: "GET",
                    headers: { accept: "application/json" },
                    lookup: guardedLookup(options.lookup ?? (systemLookup as LookupFunction)),
                    // A fresh connection each time: a pooled socket would skip the lookup.
                    agent: false,
                },
                read,
            );
            outgoing.on("error", () => finish(null));
            outgoing.end();
        } catch {
            finish(null);
        }
    });

    if (!fetched) return null;
    // Copies in and out, so a caller that changes what it was given cannot
    // change what the next caller is given.
    if (fetched.ttl > 0) cache.set(key, structuredClone(fetched.value), fetched.ttl, now());
    return fetched.value;
}
