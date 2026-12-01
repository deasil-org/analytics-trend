import { describe, expect, it } from "vitest";
import { clientIp } from "./client-ip.ts";

function request(forwardedFor?: string | string[], ip = "127.0.0.1") {
    return { ip, headers: forwardedFor === undefined ? {} : { "x-forwarded-for": forwardedFor } };
}

describe("clientIp", () => {
    it("uses the socket address when no proxy is trusted", () => {
        // Nothing in front of the collector: X-Forwarded-For is a header the
        // sender wrote, and honouring it would let anyone choose which country
        // their events are counted in.
        expect(clientIp(request("8.8.8.8"), 0)).toBe("127.0.0.1");
    });

    it("takes the entry the trusted proxy wrote, not the one the client sent", () => {
        // Each proxy appends the address it saw, so behind one proxy the rightmost
        // entry is the address that proxy observed. Everything to its left came
        // from further upstream — ultimately from the client.
        expect(clientIp(request("1.2.3.4, 203.0.113.9"), 1)).toBe("203.0.113.9");
    });

    it("counts from the right for two proxies", () => {
        expect(clientIp(request("1.2.3.4, 203.0.113.9, 172.18.0.5"), 2)).toBe("203.0.113.9");
    });

    it("handles the header arriving more than once", () => {
        // Node exposes repeated headers as an array, and a chain split across two
        // of them is still one chain.
        expect(clientIp(request(["1.2.3.4", "203.0.113.9"]), 1)).toBe("203.0.113.9");
    });

    it("falls back to the socket address when the header is missing or too short", () => {
        // A stripped header or a wrong hop count. The socket address is the only
        // thing actually observed rather than claimed.
        expect(clientIp(request(undefined), 1)).toBe("127.0.0.1");
        expect(clientIp(request(""), 1)).toBe("127.0.0.1");
        expect(clientIp(request("203.0.113.9"), 2)).toBe("127.0.0.1");
    });

    it("tolerates the spacing real proxies produce", () => {
        expect(clientIp(request("1.2.3.4,203.0.113.9 "), 1)).toBe("203.0.113.9");
    });
});
