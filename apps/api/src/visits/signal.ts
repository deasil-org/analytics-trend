import { ENGAGEMENT_EVENT } from "@analyticstrend/event-schema";
import { Prisma } from "@prisma/client";

// The web SDK's page_engagement signal: stored as a raw
// event so visits can be counted from it, and nothing else. It is never
// activity, never an event in a count, a step or a goal.
export { ENGAGEMENT_EVENT };

/** The SQL condition that leaves signals out, for an Event aliased `alias`. */
export function notSignal(alias: string): Prisma.Sql {
    return Prisma.sql`${Prisma.raw(`${alias}."name"`)} <> ${ENGAGEMENT_EVENT}`;
}
