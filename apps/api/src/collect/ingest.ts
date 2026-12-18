import { LIMITS, type EventBatch } from "@analyticstrend/event-schema";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import type { Device } from "./device.ts";
import type { Location } from "./geo.ts";
import { ENGAGEMENT_EVENT } from "../visits/signal.ts";
import { DIRECT_SOURCE, pickBest, RESERVED_LABELS, sourceRank, type Resolution } from "./source.ts";

function utcDay(ts: string): Date {
    const date = new Date(ts);
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

// Both arrive over the network from whatever sent them, so nothing here
// trusts a type, a shape or a length.
function trusted(value: unknown, limit: number): string | null {
    if (typeof value !== "string" || value.length === 0 || RESERVED_LABELS.has(value.toLowerCase()))
        return null;
    return value.slice(0, limit);
}

/**
 * Where a day began, among its events sorted by time: the path of the first
 * page view, or the name of an app's first screen view. A
 * project is a website or an app, so the two share the column; a Tauri app
 * that sends both keeps whichever came first.
 */
export function entryPathOf(
    events: { name: string; props?: Record<string, unknown> }[],
): string | null {
    for (const event of events) {
        if (event.name === "page_view") {
            const path = trusted(event.props?.$path, LIMITS.MAX_CAPTURED_PATH_LENGTH);
            if (path?.startsWith("/")) return path;
        } else if (event.name === "screen_view") {
            const screen = trusted(event.props?.$screen, LIMITS.MAX_CAPTURED_PATH_LENGTH);
            if (screen) return screen;
        }
    }
    return null;
}

type IngestOptions = {
    // Resolved from the request IP, which is then discarded: a country, and a
    // region when the database knows one. Nothing finer. See collect/geo.ts.
    location?: Location;
    // Browser, OS and device families, classified from the request's headers,
    // which are then discarded. Null when the sender is not a browser.
    device?: Device | null;
    // The primary language, from the request's Accept-Language, which is then
    // discarded. Null when the request named none on the list.
    language?: string | null;
    // Whether these events mark the user as active. True for everything a
    // running client sends. False for the uninstall ping, which is the one
    // event that means the opposite: see the comment on the UserDay block
    // below, and the uninstall route in routes.ts.
    countTowardActivity?: boolean;
    // A visitor known for this day only (collect/day-visitor.ts): their ID is
    // the day's hash, so no earlier day can hold it. Never a first visit, and
    // marked so the reports leave them out of new vs returning and retention.
    dayOnly?: boolean;
    // Turns one event's props into a source. Applied per event rather than
    // once per batch, because the SDK's queue survives page loads: one batch can
    // carry two visits with two sources, and can straddle midnight. The best of
    // each day's resolutions is what that visitor-day records — see pickBest.
    resolve?: (props: Record<string, unknown> | undefined) => Resolution;
};

export async function ingestBatch(
    projectId: string,
    batch: EventBatch,
    options: IngestOptions = {},
): Promise<{ inserted: number }> {
    const { anonymousId, client, clientVersion, appVersion, events } = batch;
    const {
        location,
        device,
        language,
        countTowardActivity = true,
        dayOnly = false,
        resolve,
    } = options;
    const country = location?.country;

    // The raw-event insert and every day's UserDay maintenance must all land or
    // none do — otherwise a crash mid-batch leaves events persisted with no
    // matching UserDay rows, silently undercounting active users.
    return prisma.$transaction(async (tx) => {
        const created = await tx.event.createMany({
            data: events.map((event) => ({
                projectId,
                eventId: event.id,
                name: event.name,
                anonymousId,
                ts: new Date(event.ts),
                // On the real call path this value comes from JSON.parse-ing the
                // request body, so it is JSON-safe by construction. Prisma's
                // InputJsonValue cannot infer that from Record<string, unknown>,
                // which is also structurally compatible with a JSON array.
                props:
                    event.props === undefined ? undefined : (event.props as Prisma.InputJsonObject),
                client,
                clientVersion,
                appVersion,
                country,
            })),
            // A batch resent after an unload the page did not survive carries the
            // same event ids, and the (projectId, eventId) unique index turns each
            // repeat into a no-op rather than a second copy. The count this returns
            // is the events actually new.
            skipDuplicates: true,
        });

        // UserDay is the activity table: a row there means "this user was active
        // on this day", and a firstSeen row means "this is where they started".
        // The uninstall ping is the one event that must not write here. It is the
        // user leaving, so counting it toward daily actives inflates exactly the
        // number it should deflate — and worse, on a user with no earlier row it
        // sets firstSeen, which is the definition of an install. An uninstall
        // would register as an install.
        if (!countTowardActivity) {
            return { inserted: created.count };
        }

        // A page_engagement signal is not activity: it never
        // makes a visitor active on a day, a first visit, a source or an entry
        // page. Only the batch's other events maintain UserDay.
        const active = events.filter((event) => event.name !== ENGAGEMENT_EVENT);
        if (active.length === 0) return { inserted: created.count };

        // A batch can straddle midnight UTC, so group by day rather than assuming one.
        const days = [...new Set(active.map((event) => utcDay(event.ts).toISOString()))].map(
            (iso) => new Date(iso),
        );

        for (const day of days) {
            // firstSeen is true only when nothing earlier exists for this user. The
            // composite primary key makes the write itself idempotent, so replays and
            // retries collapse into the same single row.
            const earlier = dayOnly
                ? undefined
                : await tx.userDay.findFirst({
                      where: { projectId, anonymousId, day: { lt: day } },
                      select: { day: true },
                  });

            const ofDay = active
                .filter((event) => utcDay(event.ts).getTime() === day.getTime())
                .sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
            const source = pickBest(resolve ? ofDay.map((event) => resolve(event.props)) : []);
            const rank = sourceRank(source.source);
            const referrer = trusted(source.referrer, LIMITS.MAX_CAPTURED_VALUE_LENGTH);
            const entryPath = entryPathOf(ofDay);
            // The batch's version, timed by the day's latest event: ofDay is sorted
            // by ts, so that is its last.
            const versionAt = appVersion ? new Date(ofDay[ofDay.length - 1]!.ts) : null;

            // The stored row's rank, computed inside the statement itself.
            const storedRank = Prisma.sql`(CASE WHEN "UserDay"."source" IS NULL THEN 0
        WHEN "UserDay"."source" = ${DIRECT_SOURCE} THEN 1 ELSE 2 END)`;

            // A visitor-day's source is replaced only by one that knows more:
            // (not set), then (direct), then an actual source. Equal rank keeps what
            // is there, so the first known source still wins the day, and Direct
            // still gives way to a real source arriving later. Source, channel,
            // campaign and the link's other tags move together, decided by that one comparison — per-column
            // COALESCE once produced Google with another visit's campaign, an
            // attribution that never happened.
            //
            // Raw SQL because Prisma's update cannot compare against the row already
            // there, and one statement because that is what keeps two concurrent
            // batches for the same visitor-day — two tabs, or a retry racing a fresh
            // send — from clobbering each other.
            //
            // firstSeen is deliberately absent from the DO UPDATE list: an existing
            // row keeps the flag it has, so the demotion below stays the only thing
            // that ever changes it.
            //
            // Country and region move together, decided by whether a country is
            // already stored: per-column first-wins could keep one lookup's country
            // with another's region, a place nobody was. Every SET expression reads
            // the row as it was before this statement, so both CASEs see the same
            // stored country.
            await tx.$executeRaw`
        INSERT INTO "UserDay"
          ("projectId", "anonymousId", "day", "firstSeen", "source", "channel", "campaign", "medium",
           "content", "term", "country",
           "region", "browser", "os", "device", "language", "entryPath", "referrer", "appVersion", "appVersionAt",
           "dayOnly")
        VALUES (
          ${projectId}, ${anonymousId}, ${day}, ${earlier === null},
          ${source.source}, ${source.channel},
          ${source.campaign}, ${source.medium}, ${source.content}, ${source.term}, ${country ?? null}, ${location?.region ?? null},
          ${device?.browser ?? null}, ${device?.os ?? null}, ${device?.device ?? null}, ${language ?? null},
          ${entryPath}, ${referrer}, ${appVersion ?? null}, ${versionAt}, ${dayOnly}
        )
        ON CONFLICT ("projectId", "anonymousId", "day") DO UPDATE SET
          "source" = CASE WHEN ${rank}::int > ${storedRank}
            THEN EXCLUDED."source" ELSE "UserDay"."source" END,
          "channel" = CASE WHEN ${rank}::int > ${storedRank}
            THEN EXCLUDED."channel" ELSE "UserDay"."channel" END,
          "campaign" = CASE WHEN ${rank}::int > ${storedRank}
            THEN EXCLUDED."campaign" ELSE "UserDay"."campaign" END,
          "medium" = CASE WHEN ${rank}::int > ${storedRank}
            THEN EXCLUDED."medium" ELSE "UserDay"."medium" END,
          "content" = CASE WHEN ${rank}::int > ${storedRank}
            THEN EXCLUDED."content" ELSE "UserDay"."content" END,
          "term" = CASE WHEN ${rank}::int > ${storedRank}
            THEN EXCLUDED."term" ELSE "UserDay"."term" END,
          "referrer" = CASE WHEN ${rank}::int > ${storedRank}
            THEN EXCLUDED."referrer" ELSE "UserDay"."referrer" END,
          "country" = CASE WHEN "UserDay"."country" IS NULL
            THEN EXCLUDED."country" ELSE "UserDay"."country" END,
          "region" = CASE WHEN "UserDay"."country" IS NULL
            THEN EXCLUDED."region" ELSE "UserDay"."region" END,
          "browser" = COALESCE("UserDay"."browser", EXCLUDED."browser"),
          "os" = COALESCE("UserDay"."os", EXCLUDED."os"),
          "device" = COALESCE("UserDay"."device", EXCLUDED."device"),
          "language" = COALESCE("UserDay"."language", EXCLUDED."language"),
          "entryPath" = COALESCE("UserDay"."entryPath", EXCLUDED."entryPath"),
          -- Latest wins by event time, not by arrival: an
          -- update mid-day moves the day on, and an old queued batch arriving
          -- late cannot move it back. A batch with no version changes nothing.
          "appVersion" = CASE WHEN EXCLUDED."appVersion" IS NOT NULL
              AND ("UserDay"."appVersionAt" IS NULL OR EXCLUDED."appVersionAt" > "UserDay"."appVersionAt")
            THEN EXCLUDED."appVersion" ELSE "UserDay"."appVersion" END,
          "appVersionAt" = CASE WHEN EXCLUDED."appVersion" IS NOT NULL
              AND ("UserDay"."appVersionAt" IS NULL OR EXCLUDED."appVersionAt" > "UserDay"."appVersionAt")
            THEN EXCLUDED."appVersionAt" ELSE "UserDay"."appVersionAt" END
      `;

            // An earlier day arriving late demotes any later row that was holding the
            // flag, so exactly one firstSeen row survives per user.
            if (earlier === null) {
                await tx.userDay.updateMany({
                    where: { projectId, anonymousId, day: { gt: day }, firstSeen: true },
                    data: { firstSeen: false },
                });
            }
        }

        // The first version marks the project as having versions, which shows a
        // website its Versions report. Never moved once set.
        if (appVersion) {
            await tx.project.updateMany({
                where: { id: projectId, versionsSeenAt: null },
                data: { versionsSeenAt: new Date() },
            });
        }

        return { inserted: created.count };
    });
}
