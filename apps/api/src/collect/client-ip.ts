import type { FastifyRequest } from "fastify";

/**
 * The address the visitor's request came from, as far as it can be trusted.
 *
 * Read here rather than through Fastify's `trustProxy`, because what that
 * option does with a hop count is not what its name suggests: set to 1 behind
 * one proxy it still reports the socket address, and set to `true` it takes the
 * leftmost X-Forwarded-For entry, which is written by the client. Either way
 * the result would be wrong, and one of them lets anyone choose the country
 * their events are counted in.
 *
 * TRUST_PROXY_HOPS is how many proxies stand in front of this collector: 1 in
 * production, where Caddy does, and 0 in development, where nothing does. Each
 * proxy appends the address it saw, so the rightmost entry is the one written
 * by the proxy nearest to us and is the furthest right we can trust. Anything
 * further left was written by something upstream, ultimately by the client.
 */
export function clientIp(
    request: Pick<FastifyRequest, "headers" | "ip">,
    hops: number = Number(process.env.TRUST_PROXY_HOPS ?? 0),
): string | undefined {
    if (!Number.isInteger(hops) || hops < 1) return request.ip;

    const header = request.headers["x-forwarded-for"];
    const chain = (Array.isArray(header) ? header.join(",") : (header ?? ""))
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);

    // Fewer entries than proxies means the header was stripped or the hop count
    // is wrong. The socket address is then the only thing actually observed
    // rather than claimed.
    if (chain.length < hops) return request.ip;

    return chain[chain.length - hops];
}
