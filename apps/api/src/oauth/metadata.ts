// The documents an MCP client reads to find where to sign in (MCP authorization
// spec 2025-11-25): RFC 9728 protected resource metadata, RFC 8414
// authorization server metadata.

const SCOPES = ["read", "manage"];

export const resourceOf = (appUrl: string) => `${appUrl}/mcp`;

export function protectedResourceMetadata(appUrl: string) {
    return {
        resource: resourceOf(appUrl),
        authorization_servers: [appUrl],
        scopes_supported: [...SCOPES],
        bearer_methods_supported: ["header"],
    };
}

export function authorizationServerMetadata(appUrl: string) {
    return {
        issuer: appUrl,
        authorization_endpoint: `${appUrl}/oauth/authorize`,
        token_endpoint: `${appUrl}/oauth/token`,
        registration_endpoint: `${appUrl}/oauth/register`,
        revocation_endpoint: `${appUrl}/oauth/revoke`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
        revocation_endpoint_auth_methods_supported: ["none"],
        client_id_metadata_document_supported: true,
        scopes_supported: [...SCOPES],
        // The approval's redirect carries iss (RFC 9207), against mix-up attacks.
        authorization_response_iss_parameter_supported: true,
    };
}
