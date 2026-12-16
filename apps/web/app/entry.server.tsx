import { PassThrough } from "node:stream";
import { createReadableStreamFromReadable } from "@react-router/node";
import { isbot } from "isbot";
import type { RenderToPipeableStreamOptions } from "react-dom/server";
import { renderToPipeableStream } from "react-dom/server";
import type { EntryContext } from "react-router";
import { ServerRouter } from "react-router";
import { contentSecurityPolicy, newNonce } from "./lib/csp.server.ts";
import { webPlugins } from "./plugins.ts";
import { NonceProvider } from "./lib/nonce.tsx";

// Not used here: server.ts takes these out of the build through this module,
// to ask the door before React Router sees a request, and to keep the demo's
// pass on a redirect. The production image holds server.ts and the build and
// nothing else of app/, so this is how they get there with everything they
// import.
export { demoDoor, keepDemoPass } from "./lib/demo-door.server.ts";

// React Router's default server entry, with one addition: every document gets a
// fresh nonce, put on every script React renders and named in the Content
// Security Policy header, so no other inline script and nothing from another
// site can run. Development is left without the header, because
// Vite's client injects inline scripts and a websocket of its own.
export const streamTimeout = 5_000;

// Read per request rather than once at import, so the server test can render
// both ways from one module.
const enforce = () => process.env.NODE_ENV === "production";

export default function handleRequest(
    request: Request,
    responseStatusCode: number,
    responseHeaders: Headers,
    routerContext: EntryContext,
) {
    const nonce = newNonce();
    if (enforce())
        responseHeaders.set(
            "Content-Security-Policy",
            contentSecurityPolicy(nonce, new URL(request.url).pathname, webPlugins),
        );
    responseHeaders.set("Content-Type", "text/html");

    // https://httpwg.org/specs/rfc9110.html#HEAD — the headers a GET would
    // carry, and no body.
    if (request.method.toUpperCase() === "HEAD") {
        return new Response(null, { status: responseStatusCode, headers: responseHeaders });
    }

    return new Promise((resolve, reject) => {
        let shellRendered = false;
        const userAgent = request.headers.get("user-agent");

        // Bots and SPA mode wait for all content, as React Router's default does.
        const readyOption: keyof RenderToPipeableStreamOptions =
            (userAgent && isbot(userAgent)) || routerContext.isSpaMode
                ? "onAllReady"
                : "onShellReady";

        let timeoutId: ReturnType<typeof setTimeout> | undefined = setTimeout(
            () => abort(),
            streamTimeout + 1000,
        );

        const { pipe, abort } = renderToPipeableStream(
            <NonceProvider value={nonce}>
                <ServerRouter context={routerContext} url={request.url} nonce={nonce} />
            </NonceProvider>,
            {
                nonce,
                [readyOption]() {
                    shellRendered = true;
                    const body = new PassThrough({
                        final(callback) {
                            clearTimeout(timeoutId);
                            timeoutId = undefined;
                            callback();
                        },
                    });
                    const stream = createReadableStreamFromReadable(body);

                    pipe(body);
                    resolve(
                        new Response(stream, {
                            headers: responseHeaders,
                            status: responseStatusCode,
                        }),
                    );
                },
                onShellError(error: unknown) {
                    reject(error);
                },
                onError(error: unknown) {
                    responseStatusCode = 500;
                    if (shellRendered) console.error(error);
                },
            },
        );
    });
}
