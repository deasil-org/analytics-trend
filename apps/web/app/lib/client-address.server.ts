// The address a signup came from, read as the collector reads it
// (apps/api/src/collect/client-ip.ts). Each proxy appends the address it saw,
// so the entry TRUST_PROXY_HOPS from the right is the furthest we can trust;
// anything further left was written by the client. Undefined when nothing
// trustworthy is there: in development no proxy sets the header, and this
// server's own socket never reaches React Router's request.
//
// Anything that can be asked for a header by name: a Request's Headers, or
// the server's own raw ones, which the demo's door reads before a Request
// exists (demo-door.server.ts).
export function clientAddress(
    headers: { get(name: string): string | null },
    hops: number = Number(process.env.TRUST_PROXY_HOPS ?? 0),
): string | undefined {
    if (!Number.isInteger(hops) || hops < 1) return undefined;
    const chain = (headers.get("x-forwarded-for") ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
    return chain.length < hops ? undefined : chain[chain.length - hops];
}
