import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { GoalRecord } from "../goals/change.ts";
import type { GoalFill } from "../goals/rollup.ts";
import { resolveToken } from "../tokens/tokens.ts";
import { createLimiter } from "./limit.ts";
import { buildServer } from "./server.ts";

// The MCP endpoint. Stateless: each request carries its token,
// and gets a server of its own acting as that token's owner. The session
// cookie is never read here, so a signed-in browser cannot be made to call it.

const CALLS_PER_MINUTE = 60;

export async function mcpRoutes(
    app: FastifyInstance,
    options: { fillGoal: GoalFill; appUrl: string },
) {
    const limiter = createLimiter({ limit: CALLS_PER_MINUTE, windowMs: 60_000 });
    // As goalRoutes does: a goal made through MCP is counted in the background.
    const startFill = (goal: GoalRecord) =>
        void options
            .fillGoal(goal)
            .catch((error: unknown) =>
                app.log.error({ err: error, goalId: goal.id }, "goal fill failed"),
            );

    app.post("/mcp", async (request, reply) => {
        const header = request.headers.authorization;
        const secret =
            typeof header === "string" && header.startsWith("Bearer ")
                ? header.slice("Bearer ".length).trim()
                : "";
        const caller = secret ? await resolveToken(secret, new Date()) : null;
        if (!caller) {
            // A token that was sent but is unknown or expired is named as the fault
            // (RFC 6750 §3), so a signed-in client knows to refresh or sign in again;
            // without one, the challenge only says where to sign in.
            const challenge = `Bearer resource_metadata="${options.appUrl}/.well-known/oauth-protected-resource/mcp", scope="read"`;
            return reply
                .code(401)
                .header(
                    "www-authenticate",
                    secret ? `${challenge}, error="invalid_token"` : challenge,
                )
                .send({
                    error: "Sign in from your client, or send a token as Authorization: Bearer at_pat_…",
                });
        }
        const allowed = limiter.take(caller.tokenId, Date.now());
        if (!allowed.ok) {
            return reply
                .code(429)
                .header("retry-after", String(allowed.retryAfterSeconds))
                .send({
                    error: `Too many calls. Try again in ${allowed.retryAfterSeconds} seconds.`,
                });
        }

        const server = buildServer(caller, { log: request.log, startFill, appUrl: options.appUrl });
        const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
        });
        reply.hijack();
        reply.raw.on("close", () => {
            void transport.close();
            void server.close();
        });
        // The reply is hijacked, so Fastify's error handler cannot answer an
        // error from here on: answer it ourselves, or the client waits for its
        // own timeout.
        try {
            await server.connect(transport);
            await transport.handleRequest(request.raw, reply.raw, request.body);
        } catch (error) {
            request.log.error({ err: error, tokenId: caller.tokenId }, "mcp request failed");
            if (reply.raw.headersSent) {
                reply.raw.destroy();
                return;
            }
            reply.raw.writeHead(500, { "content-type": "application/json" });
            reply.raw.end(
                JSON.stringify({
                    jsonrpc: "2.0",
                    error: { code: -32603, message: "Internal error" },
                    id: null,
                }),
            );
        }
    });

    // Stateless: there is no stream to open with GET and no session to end with DELETE.
    const usePost = (_request: FastifyRequest, reply: FastifyReply) =>
        reply.code(405).header("allow", "POST").send({ error: "Use POST." });
    app.get("/mcp", usePost);
    app.delete("/mcp", usePost);
}
