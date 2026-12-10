import {
    LIMITS,
    validateEnvelope,
    validateEvent,
    type IncomingEvent,
} from "@analyticstrend/event-schema";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { prisma } from "../db.ts";
import { filterByCardinality } from "./cardinality.ts";
import { clientIp } from "./client-ip.ts";
import { sharedDatasets } from "./datasets.ts";
import { classifyUserAgent, declaredDevice, isBotUserAgent } from "./device.ts";
import { languageOf } from "./language.ts";
import { lookupLocation } from "./geo.ts";
import { ingestBatch } from "./ingest.ts";
import { countOrigin } from "./origin-count.ts";
import { touchReceived } from "./received.ts";
import { ENGAGEMENT_EVENT } from "../visits/signal.ts";
import { isAllowed, originKey } from "./origin.ts";
import { isSpam, resolveSource } from "./source.ts";
import type { PausedProjects } from "./paused.ts";
import type { RateLimiter } from "./rate-limit.ts";
import { noteRefused } from "../billing/stopped.ts";

// Sentinel clientVersion for pings sent from runtime.setUninstallURL rather
// than the real SDK, so a future query over clientVersion knows to expect it.
const UNINSTALL_CLIENT_VERSION = "uninstall-url";

export async function collectRoutes(
    app: FastifyInstance,
    limits: {
        limiter: RateLimiter;
        sender: RateLimiter;
        paused: PausedProjects;
        stopped: PausedProjects;
        billingUrl: string;
    },
) {
    // The sending address is a key in the limiter's memory, never stored.
    const takeForSender = (request: FastifyRequest, projectId: string, count: number) => {
        const address = clientIp(request);
        return address ? limits.sender.take(`${projectId} ${address}`, count) : 0;
    };

    // One endpoint, one error semantics: anything wrong with the *envelope* is
    // a 400, because the request as a whole cannot be attributed or stored.
    // Anything wrong with an individual *event* — a bad name, an unparseable
    // timestamp, oversized props — is filtered out and reported, exactly as a
    // cardinality rejection already was, and the rest of the batch is accepted.
    //
    // Failing the batch on one bad event was silent, permanent data loss: both
    // transports classify 400 as non-retryable, so the client dropped the whole
    // chunk, and an integrator with no onError hook got no signal at all. One
    // event named with a space cost ninety-nine good events per batch, forever.
    app.post("/v1/collect", async (request, reply) => {
        const envelope = validateEnvelope(request.body);
        if (!envelope.ok) {
            return reply.code(400).send({ error: envelope.error });
        }

        const project = await prisma.project.findUnique({
            where: { writeKey: envelope.envelope.writeKey },
            select: {
                id: true,
                accountId: true,
                kind: true,
                allowedOrigins: true,
                allowAnyFirefoxSafari: true,
                isDemo: true,
            },
        });
        // A demo project holds only what the server makes up,
        // so its key is refused exactly as an unknown one is.
        if (!project || project.isDemo) {
            return reply.code(401).send({ error: "Unknown write key" });
        }

        // Crawlers and headless browsers are dropped whole, before any work: none
        // of what they send is a person's. Answered 202 like any other filtering,
        // with the reason, so an integrator testing from a headless browser can
        // see why nothing arrived.
        const userAgent = request.headers["user-agent"];
        if (isBotUserAgent(userAgent)) {
            return reply
                .code(202)
                .send({ accepted: 0, rejectedNames: [], invalidEvents: [], filtered: "bot" });
        }

        // A filter on the data, not access control: CORS still admits any origin
        // (app.ts), and a script can claim whichever origin it likes. This keeps a
        // copied snippet on someone else's site out of the numbers. Answered 202 like the bot filter, so the SDKs do not
        // retry. Nothing about the refusal is logged; the count is the record.
        const origin = originKey(request.headers.origin);
        if (!isAllowed(origin, project)) {
            await countOrigin(project.id, origin, { accepted: 0, refused: envelope.events.length });
            return reply
                .code(202)
                .send({ accepted: 0, rejectedNames: [], invalidEvents: [], filtered: "origin" });
        }

        // An account with no plan, from day 30 of its lifecycle:
        // an error the SDKs do not retry, and nothing stored. Noted, at most once a
        // minute, so its admins hear that their app is still sending.
        if (await limits.stopped.has(project.id)) {
            await noteRefused(project.accountId);
            return reply
                .code(402)
                .send({ error: `This account has no plan. Choose one at ${limits.billingUrl}` });
        }

        // A plug-in's refusal, answered as it gives it, with nothing stored.
        // A plug-in that fails refuses nothing (plugins/host.ts).
        const refusal = await request.server.plugins.collection(project.accountId, new Date());
        if (refusal) return reply.code(refusal.status).send(refusal.body);

        // Per project, so one runaway project cannot crowd out the rest, and
        // first per sending address within it, so one sender cannot spend the
        // share the site's other visitors need. The SDKs retry a 429 later with
        // the same event ids, so a short spike loses nothing.
        const senderWait = takeForSender(request, project.id, envelope.events.length);
        if (senderWait > 0) {
            return reply
                .code(429)
                .header("retry-after", String(senderWait))
                .send({ error: "Too many events from this sender; try again shortly" });
        }
        const wait = limits.limiter.take(project.id, envelope.events.length);
        if (wait > 0) {
            return reply
                .code(429)
                .header("retry-after", String(wait))
                .send({ error: "Too many events from this project; try again shortly" });
        }

        // An account past its pause point this month. Answered 202 like
        // the bot and origin filters, so the SDKs do not retry, and nothing is
        // stored. It ends on the 1st, or when the plan changes.
        if (await limits.paused.has(project.id)) {
            return reply
                .code(202)
                .send({ accepted: 0, rejectedNames: [], invalidEvents: [], filtered: "paused" });
        }

        // Reported by index rather than by name, unlike rejectedNames: an event
        // that failed validation may have no usable name to report — that is
        // often the very thing that was wrong with it — and the index is the one
        // identifier the caller can always map back to what it sent.
        const valid: IncomingEvent[] = [];
        const invalidEvents: { index: number; error: string }[] = [];
        envelope.events.forEach((candidate, index) => {
            const result = validateEvent(candidate);
            if (result.ok) valid.push(result.event);
            else invalidEvents.push({ index, error: result.error });
        });

        // Skipped entirely when nothing survived validation: filterByCardinality
        // would otherwise run two queries to answer a question about no names.
        const rejected =
            valid.length === 0
                ? []
                : (
                      await filterByCardinality(
                          project.id,
                          valid.map((event) => event.name),
                      )
                  ).rejected;

        const named = valid.filter((event) => !rejected.includes(event.name));

        // Referrer spam is bot traffic by definition, so it is dropped rather than
        // stored with a null source: junk in the visitor counts is where it does
        // the most damage. Filtered per event, like every other rejection on this
        // endpoint, so a batch mixing spam with real traffic keeps the real part.
        const datasets = sharedDatasets();
        const keptEvents = named.filter((event) => !isSpam(event.props, datasets));

        if (keptEvents.length === 0) {
            // Counted even with nothing stored, so an origin sending only invalid
            // events still shows where it comes from.
            await countOrigin(project.id, origin, { accepted: 0, refused: 0 });
            return reply.code(202).send({ accepted: 0, rejectedNames: rejected, invalidEvents });
        }

        // Resolved here and never stored: the address is read off the request,
        // turned into a country and a region, and goes no further. Nothing
        // downstream of this line has it, and no column holds it. A batch saying
        // location: false comes from someone who declined location (Firefox's
        // locationInfo), and then the address is not even looked up.
        const location =
            envelope.envelope.location === false ? undefined : lookupLocation(clientIp(request));

        // Read the same way as the address: classified here into families, and
        // the headers themselves go no further. Node joins a repeated Sec-CH-UA
        // into one list, which is what HTTP says it is; the type still admits an
        // array, and one would be treated as absent rather than guessed at.
        const brands = request.headers["sec-ch-ua"];
        // A native app's User-Agent names no browser or system, so the system and
        // device type it declares are used instead; a browser's always wins.
        const device =
            classifyUserAgent(userAgent, typeof brands === "string" ? brands : undefined) ??
            declaredDevice(envelope.envelope);
        // Read the same way: reduced to a primary language, and the header goes
        // no further (privacy promise 1.15).
        const acceptLanguage = request.headers["accept-language"];
        const language = languageOf(
            typeof acceptLanguage === "string" ? acceptLanguage : undefined,
        );

        // An uninstall event, which an app's desktop uninstaller sends, is the
        // user leaving: stored and counted, but never an active day or an install,
        // as on the uninstall route. The rest of its batch counts as usual.
        const leaving = keptEvents.filter((event) => event.name === "uninstall");
        const staying = keptEvents.filter((event) => event.name !== "uninstall");
        const options = {
            location,
            device,
            language,
            resolve: (props: Record<string, unknown> | undefined) => resolveSource(props, datasets),
        };
        let inserted = 0;
        if (staying.length > 0) {
            // Resolved per event, not once per batch: see IngestOptions.resolve.
            inserted += (
                await ingestBatch(project.id, { ...envelope.envelope, events: staying }, options)
            ).inserted;
        }
        if (leaving.length > 0) {
            inserted += (
                await ingestBatch(
                    project.id,
                    { ...envelope.envelope, events: leaving },
                    { ...options, countTowardActivity: false },
                )
            ).inserted;
        }
        await countOrigin(project.id, origin, { accepted: inserted, refused: 0 });
        // A batch of visible-time signals alone is no sign that events are
        // arriving: it must neither end a silence nor hold one off.
        if (inserted > 0 && keptEvents.some((event) => event.name !== ENGAGEMENT_EVENT))
            await touchReceived(project.id);
        return reply.code(202).send({ accepted: inserted, rejectedNames: rejected, invalidEvents });
    });

    app.get<{
        Querystring: { k?: string | string[]; u?: string | string[]; l?: string | string[] };
    }>("/v1/uninstall", async (request, reply) => {
        const { k: writeKey, u: anonymousId } = request.query;
        // l=0: the extension's person declined location, the same choice a
        // batch's location: false carries. The SDK writes it into the link.
        const locationDeclined = request.query.l === "0";

        // The browser is already tearing the extension down; nobody will read an
        // error. Answer 204 (or the project's page, below) and drop anything we
        // cannot attribute.
        //
        // These checks are stricter than they look. A repeated query parameter
        // (?k=a&k=b) arrives as an array, which would otherwise reach Prisma and
        // throw a 500 out of a route that promises never to fail. And
        // anonymousId lands in a primary-key column, so it gets the same length
        // bound validateBatch applies on the POST path.
        if (
            typeof writeKey !== "string" ||
            writeKey.length === 0 ||
            writeKey.length > LIMITS.MAX_ID_LENGTH ||
            typeof anonymousId !== "string" ||
            anonymousId.length === 0 ||
            anonymousId.length > LIMITS.MAX_ID_LENGTH
        ) {
            return reply.code(204).send();
        }

        const project = await prisma.project.findUnique({
            where: { writeKey },
            select: { id: true, accountId: true, isDemo: true, uninstallPage: true },
        });
        if (!project || project.isDemo) return reply.code(204).send();

        // The project's page, if it chose one, whether or not the uninstall is
        // stored: the person should land there either way. The address is the
        // project's alone, so nothing of theirs (key, id, location choice)
        // goes along, and no referrer either.
        const leave = () =>
            project.uninstallPage
                ? reply
                      .code(302)
                      .header("location", project.uninstallPage)
                      .header("referrer-policy", "no-referrer")
                      .header("cache-control", "no-store")
                      .send()
                : reply.code(204).send();

        // A paused account stores nothing, an uninstall included.
        if (
            (await limits.stopped.has(project.id)) ||
            (await limits.paused.has(project.id)) ||
            (await request.server.plugins.collection(project.accountId, new Date()))
        )
            return leave();
        // A plain GET anyone can repeat: it takes from the same rates as a
        // batch, and past them is dropped, unanswered as ever.
        if (takeForSender(request, project.id, 1) > 0 || limits.limiter.take(project.id, 1) > 0)
            return leave();

        // countTowardActivity: false — the event is recorded, but it writes no
        // UserDay row. An uninstall is the user leaving; counting it toward
        // daily actives inflates the number it should deflate, and on a user
        // with no earlier row it would set the firstSeen flag, which is the
        // definition of an install. An uninstall would register as an install.
        await ingestBatch(
            project.id,
            {
                writeKey,
                client: "extension",
                clientVersion: UNINSTALL_CLIENT_VERSION,
                anonymousId,
                events: [{ name: "uninstall", ts: new Date().toISOString() }],
            },
            {
                location: locationDeclined ? undefined : lookupLocation(clientIp(request)),
                countTowardActivity: false,
            },
        );

        return leave();
    });
}
