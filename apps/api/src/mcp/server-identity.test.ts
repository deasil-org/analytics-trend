import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it } from "vitest";
import { INSTRUCTIONS, serverIdentity } from "./server.ts";

// A client lists the server by what it says when it connects: AnalyticsTrend,
// with a line on what it does, its logo and its guide, rather than a bare id
// and a generic icon. The logo is served by the copy itself, since clients
// show only images from the server's own host.

const HOSTED = "https://analyticstrend.com";
const COPY = "https://analytics.example.org";
const PUBLIC = resolve(import.meta.dirname, "../../../web/public");

describe("the server's identity", () => {
    it("names AnalyticsTrend, says what it does, and links the guide", () => {
        const identity = serverIdentity(HOSTED, { EDITION: "hosted" });
        expect(identity.name).toBe("analyticstrend");
        expect(identity.title).toBe("AnalyticsTrend");
        // The official MCP Registry allows 100 characters, and lists the same line.
        expect(identity.description.length).toBeLessThanOrEqual(100);
        expect(identity.websiteUrl).toBe("https://analyticstrend.com/docs/guide/connect-ai");
    });

    it("offers logos the web app serves, from the server's own address", () => {
        for (const appUrl of [HOSTED, COPY]) {
            for (const icon of serverIdentity(appUrl, { EDITION: "" }).icons) {
                expect(icon.src.startsWith(`${appUrl}/`), icon.src).toBe(true);
                expect(
                    existsSync(resolve(PUBLIC, icon.src.slice(appUrl.length + 1))),
                    icon.src,
                ).toBe(true);
            }
        }
    });

    it("sends a self-hosted copy's clients to the published guide, which the copy does not serve", () => {
        expect(serverIdentity(COPY, { EDITION: "" }).websiteUrl).toBe(
            "https://analyticstrend.com/docs/guide/connect-ai",
        );
    });

    it("reaches a client as its server info when it connects", async () => {
        const server = new McpServer(serverIdentity(HOSTED, { EDITION: "hosted" }), {
            instructions: INSTRUCTIONS,
        });
        const client = new Client({ name: "test", version: "1.0.0" });
        const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
        await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
        try {
            const info = client.getServerVersion();
            expect(info?.title).toBe("AnalyticsTrend");
            expect(info?.icons?.[0]?.src).toBe("https://analyticstrend.com/favicon.svg");
            expect(info?.websiteUrl).toBe("https://analyticstrend.com/docs/guide/connect-ai");
        } finally {
            await client.close();
            await server.close();
        }
    });
});
