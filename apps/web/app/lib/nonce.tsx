import { createContext, useContext } from "react";

// The request's Content Security Policy nonce, from entry.server.tsx, for the
// few inline scripts the document carries.
const NonceContext = createContext<string | undefined>(undefined);

export const NonceProvider = NonceContext.Provider;

/**
 * The nonce on the server, from the provider. In the browser there is no
 * provider, so it is read back from a script the server rendered: browsers hide
 * the attribute but keep the `nonce` property, and passing the same value keeps
 * the hydrated markup identical to the server's.
 */
export function useNonce(): string | undefined {
    const fromServer = useContext(NonceContext);
    if (fromServer !== undefined) return fromServer;
    if (typeof document === "undefined") return undefined;
    return document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce || undefined;
}
