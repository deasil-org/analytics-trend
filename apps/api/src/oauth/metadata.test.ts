import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";

const app = buildApp({ fillGoal: async () => {} });
afterAll(() => app.close());

const APP = "https://analyticstrend.com";

describe("OAuth metadata", () => {
    it("names the resource, its server and its scopes, at both addresses", async () => {
        for (const url of [
            "/.well-known/oauth-protected-resource",
            "/.well-known/oauth-protected-resource/mcp",
        ]) {
            const response = await app.inject({ method: "GET", url });
            expect(response.statusCode).toBe(200);
            expect(response.headers["cache-control"]).toBe("public, max-age=3600");
            expect(response.json()).toEqual({
                resource: `${APP}/mcp`,
                authorization_servers: [APP],
                scopes_supported: ["read", "manage"],
                bearer_methods_supported: ["header"],
            });
        }
    });

    it("advertises S256 only, public clients, and client ID metadata documents", async () => {
        const response = await app.inject({
            method: "GET",
            url: "/.well-known/oauth-authorization-server",
        });
        expect(response.statusCode).toBe(200);
        expect(response.headers["cache-control"]).toBe("public, max-age=3600");
        expect(response.json()).toEqual({
            issuer: APP,
            authorization_endpoint: `${APP}/oauth/authorize`,
            token_endpoint: `${APP}/oauth/token`,
            registration_endpoint: `${APP}/oauth/register`,
            revocation_endpoint: `${APP}/oauth/revoke`,
            response_types_supported: ["code"],
            grant_types_supported: ["authorization_code", "refresh_token"],
            code_challenge_methods_supported: ["S256"],
            token_endpoint_auth_methods_supported: ["none"],
            revocation_endpoint_auth_methods_supported: ["none"],
            client_id_metadata_document_supported: true,
            scopes_supported: ["read", "manage"],
            authorization_response_iss_parameter_supported: true,
        });
    });
});
