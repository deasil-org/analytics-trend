import { describe, expect, it } from "vitest";
import { clientAddress } from "./client-address.server.ts";

const headers = (forwarded?: string) =>
    new Headers(forwarded ? { "x-forwarded-for": forwarded } : {});

describe("clientAddress", () => {
    it("takes the entry the nearest trusted proxy wrote, not one the client wrote", () => {
        expect(clientAddress(headers("6.6.6.6, 203.0.113.9"), 1)).toBe("203.0.113.9");
    });

    it("knows nothing with no trusted proxy, or a header shorter than the hop count", () => {
        expect(clientAddress(headers("203.0.113.9"), 0)).toBeUndefined();
        expect(clientAddress(headers(), 1)).toBeUndefined();
    });
});
