import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { FastifyBaseLogger } from "fastify";
import type { GoalRecord } from "../goals/change.ts";
import type { Caller } from "../tokens/tokens.ts";
import { registerReadTools } from "./read-tools.ts";
import { docsOrigin } from "./search-docs.ts";
import { registerWriteTools } from "./write-tools.ts";

export type ToolDeps = {
    log: FastifyBaseLogger;
    startFill: (goal: GoalRecord) => void;
    appUrl: string;
};

// What a client is told before it reads a number, so an AI
// does not report browsers as people or a withheld step as zero.
export const INSTRUCTIONS = [
    "AnalyticsTrend counts visitors (websites) or users (extensions), and each is one browser, not one person: the same person on two devices is two.",
    "Visitor counts by page, and funnels, cover at most the last 90 days, the raw events still held; each answer's scope says from when it counts.",
    "A funnel step marked withheld was reached by fewer than 5 visitors, never zero, and is not shown so that nobody can be singled out.",
    "Raw events and visitor identifiers are not available here; every answer is a total the dashboard also shows.",
    "A website with Storage off stores nothing on visitors' devices and counts each visitor for one day only: they count once for each day they visit, and are left out of retention and new visitors; an answer's dayOnlyNote says so when it applies, and describe_project gives the setting.",
    "An answer's imported days came from another tool (Google Analytics, Plausible or Fathom) as daily totals; its importedNote says which days, and that their visitors add up day by day.",
    "Each answer has a link to the dashboard page showing the same numbers: offer it with them, so the reader can check.",
].join(" ");

/**
 * How the server introduces itself when a client connects: the name, a line
 * on what it does, the logo and where to read more, so a client lists it as
 * AnalyticsTrend with its logo, not as a bare id. The logo is the copy's own,
 * as clients show only images from the server's own host; the guide is on
 * analyticstrend.com, which alone serves the docs.
 */
export function serverIdentity(appUrl: string, env: NodeJS.ProcessEnv = process.env) {
    return {
        name: "analyticstrend",
        title: "AnalyticsTrend",
        version: "1.0.0",
        description:
            "Ask your AI about your product analytics: websites, extensions and apps. Totals only, no raw events.",
        websiteUrl: `${docsOrigin(appUrl, env)}/docs/guide/connect-ai`,
        icons: [
            { src: `${appUrl}/favicon.svg`, mimeType: "image/svg+xml", sizes: ["any"] },
            { src: `${appUrl}/icon-192.png`, mimeType: "image/png", sizes: ["192x192"] },
            { src: `${appUrl}/icon-512.png`, mimeType: "image/png", sizes: ["512x512"] },
        ],
    };
}

/** A server for one request, acting as one token's owner. */
export function buildServer(caller: Caller, deps: ToolDeps): McpServer {
    const server = new McpServer(serverIdentity(deps.appUrl), { instructions: INSTRUCTIONS });
    registerReadTools(server, caller, deps);
    registerWriteTools(server, caller, deps);
    return server;
}
