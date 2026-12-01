import { Pagination, Table, usePages } from "deasil-components";
import { useLocale, useT } from "../i18n/react.tsx";
import { countryName, timeAgo } from "../lib/dashboard.ts";
import { formatDateTime } from "../lib/dates.ts";

export type ActivityRow = {
    id: string;
    name: string;
    ts: string;
    props: unknown;
    country: string | null;
    client: string;
    visitor: string;
};

// Properties as a compact "key: value" line. Nested values are shown as JSON
// rather than dropped, because a property a customer sent is something they
// will want to see was received.
export function describeProps(props: unknown): string {
    if (!props || typeof props !== "object" || Array.isArray(props)) return "";
    return Object.entries(props as Record<string, unknown>)
        .map(
            ([key, value]) =>
                `${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`,
        )
        .join(" · ");
}

/**
 * Raw events as they arrived, newest first. This is the one view on the
 * dashboard that is live rather than rolled up hourly, which makes it the
 * answer to "is my install working?" — the first question every customer has.
 */
export function ActivityTable({
    events,
    now,
    caption,
    timeZone,
    paged = false,
}: {
    events: ActivityRow[];
    now: string;
    caption: string;
    timeZone: string;
    // A page of 15 at a time, for the Events page's 50; the overview's few show whole.
    paged?: boolean;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const locale = useLocale();
    const pages = usePages(events, paged ? undefined : Math.max(1, events.length));
    return (
        <div className="activity">
            <Table
                caption={caption}
                captionHidden
                columns={[
                    { id: "c0", label: tr("when") },
                    { id: "c1", label: tr("event") },
                    { id: "c2", label: tr("details") },
                    { id: "c3", label: tr("country") },
                    { id: "c4", label: tr("visitor") },
                ]}
                rows={pages.rows}
                rowKey={(event) => String(event.id)}
                narrowLayout="cards"
                cell={(event, column) => {
                    switch (column) {
                        case "c0":
                            return (
                                <time
                                    dateTime={event.ts}
                                    title={formatDateTime(event.ts, timeZone, locale)}
                                >
                                    {timeAgo(event.ts, now, td)}
                                </time>
                            );
                        case "c1":
                            return <span className="identifier">{event.name}</span>;
                        case "c2":
                            return (
                                <span className="activity-details">
                                    {describeProps(event.props) || <span className="muted">—</span>}
                                </span>
                            );
                        case "c3":
                            return event.country ? (
                                countryName(event.country, locale)
                            ) : (
                                <span className="muted">{tr("unknown")}</span>
                            );
                        default:
                            return <span className="identifier muted">{event.visitor}</span>;
                    }
                }}
            />
            <Pagination aria-label={tr("pagesOfLatest")} {...pages} />
        </div>
    );
}
