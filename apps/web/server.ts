// Custom server: Fastify hosts React Router's SSR request handler instead of
// the default Express-based @react-router/serve, so this app and the collector
// share one HTTP stack. React Router adapts to the Web Fetch API rather than
// any one framework's types, so any Node server can host it; this file is the
// bridge that converts Fastify's raw request into a Web Request and streams
// the Web Response back out.

import { createServer } from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import Fastify from "fastify";
import { createRequestHandler, type ServerBuild } from "react-router";
import { declaredTooLarge, limitBody } from "./app/lib/body-limit.server.ts";
import { logPath, requestUrl } from "./app/lib/url.ts";

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const build = (await import(
    isProduction ? "./build/server/index.js" : "virtual:react-router/server-build"
)) as unknown as ServerBuild;

const handler = createRequestHandler(build, process.env.NODE_ENV);

// The demo's door (app/lib/demo-door.server.ts), out of the build's entry
// module: the production image holds this file and the build, and nothing
// else of app/. Without it a crawler working through the demo takes the whole
// site down, as on 2026-11-13, so the server does not start without it.
//
// The door answers a request by itself (an Answer: a refusal, the small page
// that asks for a pass, or a pass), lets it in as it is (null), or lets it in
// with a pass found in its address (an Admission).
type Answer = { status: number; headers: Record<string, string>; body: string };
type Admission = { url: string; pass: string | null };
type DemoDoor = (request: {
    method?: string;
    url: string;
    headers: Record<string, string | string[] | undefined>;
}) => Answer | Admission | null;
type KeepDemoPass = (location: string, pass: string) => string;
const { demoDoor, keepDemoPass } = build.entry.module as unknown as {
    demoDoor?: DemoDoor;
    keepDemoPass?: KeepDemoPass;
};
if (typeof demoDoor !== "function" || typeof keepDemoPass !== "function") {
    throw new Error(
        "The server build has no demoDoor or keepDemoPass: app/entry.server.tsx must export both.",
    );
}

// The pass of a request the door let in with it in its address, kept for as
// long as the request is, in case the app answers with a redirect.
const passOf = new WeakMap<object, string>();

const fastify = Fastify({
    // Each request line records its method and a masked path, and nothing else.
    // Fastify's default adds the connecting address and the full URL, which
    // would put visitors' addresses, reset tokens and invitation tokens in the
    // log. See documentation/privacy-promises.md.
    logger: {
        serializers: {
            req: (request: { method: string; url: string }) => ({
                method: request.method,
                url: logPath(request.url),
            }),
        },
    },
    serverFactory: (fastifyHandler) => createServer(fastifyHandler),
});

// Fastify parses request bodies before a handler runs, which would both 415
// the application/x-www-form-urlencoded an HTML form posts by default, and
// drain the underlying Node stream so nothing is left for React Router's own
// request.formData() to read. Hand every content type through as an opaque,
// unconsumed stream instead.
fastify.removeAllContentTypeParsers();
fastify.addContentTypeParser("*", (_request, payload, done) => {
    done(null, payload);
});

// Asked first of all, before a route is matched: a demo request that is
// turned away costs no API call and nothing rendered, only a string that was
// built once.
//
// A request let in with a pass in its address is passed on without it: the
// app never sees a pass, so no loader reads one and no link is drawn with one.
fastify.addHook("onRequest", async (request, reply) => {
    // A body declared over the limit is refused before a byte of it is read;
    // one that grows past it unannounced is stopped as it arrives (below).
    if (declaredTooLarge(request.raw.headers))
        return reply.status(413).type("text/plain").send("Payload Too Large");
    const answer = demoDoor({
        method: request.method,
        url: request.raw.url ?? "/",
        headers: request.raw.headers,
    });
    if (!answer) return;
    if ("status" in answer)
        return reply.status(answer.status).headers(answer.headers).send(answer.body);
    request.raw.url = answer.url;
    if (answer.pass !== null) passOf.set(request.raw, answer.pass);
});

if (isProduction) {
    const clientBuildDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "build/client");
    await fastify.register(fastifyStatic, { root: clientBuildDir, prefix: "/", wildcard: false });
}

fastify.all("/*", async (request, reply) => {
    const url = requestUrl({
        headers: request.headers,
        protocol: request.protocol,
        rawUrl: request.raw.url ?? "/",
    });
    const hasBody = request.method !== "GET" && request.method !== "HEAD";

    const webRequest = new Request(url, {
        method: request.method,
        headers: new Headers(request.raw.headers as Record<string, string>),
        // @ts-expect-error -- Node's Request accepts a Readable-derived web stream
        // body; the DOM lib types do not yet reflect the Node runtime's interop.
        body: hasBody ? Readable.toWeb(limitBody(request.raw)) : undefined,
        duplex: hasBody ? "half" : undefined,
    });

    const response = await handler(webRequest);

    reply.status(response.status);
    response.headers.forEach((value, key) => reply.header(key, value));
    // /demo answers with a redirect to the demo's first project. The app wrote
    // it without the pass, which it never saw, so the pass is put back: without
    // it the next request would be asked for one again.
    const pass = passOf.get(request.raw);
    const location = response.headers.get("location");
    if (
        pass !== undefined &&
        location !== null &&
        response.status >= 300 &&
        response.status < 400
    ) {
        reply.header("location", keepDemoPass(location, pass));
    }
    return reply.send(response.body ? Readable.fromWeb(response.body as never) : null);
});

await fastify.listen({ port: PORT, host: "0.0.0.0" });
