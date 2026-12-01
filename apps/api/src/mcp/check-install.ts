import { prisma } from "../db.ts";
import { docsOrigin } from "./search-docs.ts";
import type { Locale } from "../i18n/locale.ts";

// check_install: whether events arrived in the last few
// minutes, and which. Event names and counts alone: no properties, no
// identifiers.

const DAY = 86_400_000;
const GUIDES: Record<string, string> = {
    web: "install-web",
    extension: "install-chrome",
    app: "install-app",
};

export type CheckInstall = {
    minutes: number;
    arrived: boolean;
    newest: string | null;
    events: { name: string; count: number }[];
    installGuide?: string;
};

/**
 * The window is on createdAt, when the server received the event, so a device
 * whose clock is off does not hide one. ts is bounded to the last day as well,
 * only so the (projectId, ts) index serves the query.
 */
export async function checkInstall(
    project: { id: string; kind: string },
    minutes: number,
    now: Date,
    // The locale is looked up only when it is needed: when nothing arrived.
    docs?: { appUrl: string; locale: Locale | (() => Promise<Locale>) },
): Promise<CheckInstall> {
    const groups = await prisma.event.groupBy({
        by: ["name"],
        where: {
            projectId: project.id,
            ts: { gte: new Date(now.getTime() - DAY) },
            createdAt: { gte: new Date(now.getTime() - minutes * 60_000) },
        },
        _count: { _all: true },
        _max: { createdAt: true },
    });
    const events = groups
        .map((group) => ({ name: group.name, count: group._count._all }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const newest = groups.reduce<Date | null>(
        (latest, group) =>
            group._max.createdAt && (!latest || group._max.createdAt > latest)
                ? group._max.createdAt
                : latest,
        null,
    );
    const result: CheckInstall = {
        minutes,
        arrived: events.length > 0,
        newest: newest?.toISOString() ?? null,
        events,
    };
    const guide = GUIDES[project.kind];
    if (!result.arrived && guide && docs) {
        const locale = typeof docs.locale === "function" ? await docs.locale() : docs.locale;
        // The docs are analyticstrend.com's; a self-hosted copy serves none (search-docs.ts).
        result.installGuide = `${docsOrigin(docs.appUrl)}/docs${locale === "en" ? "" : `/${locale}`}/guide/${guide}`;
    }
    return result;
}
