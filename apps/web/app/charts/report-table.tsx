import { useState } from "react";
import type { Locale } from "../i18n/locales.ts";
import { formatPercent } from "../i18n/format.ts";
import { useLocale, useT } from "../i18n/react.tsx";
import { Pagination, Table, usePages, type TableColumn, type TableSort } from "deasil-components";
import { shareText } from "./states.ts";
import "./charts.css";
import { DownloadCsv } from "../components/download-csv.tsx";

export type ReportRow = {
    value: string;
    label: string;
    count: number;
    /** The previous period's count, or null when there is no previous period. */
    previous: number | null;
    /** Where clicking the name goes: the same page, filtered to this row. */
    href?: string;
    /** The row's place in the trend above, 1 to 5, for its colour swatch. */
    series?: number;
    /** A second count beside the first (new visitors; a page's visitors), or null when unknown. */
    second?: number | null;
    /** A word after the name, in a badge (the newest version). */
    tag?: string;
    /** What the extra columns show for this row, by column id (a goal's conversions and rate). */
    extras?: Record<string, React.ReactNode>;
    /** What a sortable extra column sorts this row by, by column id; null sorts last. */
    extraSort?: Record<string, number | null>;
};

/** A column after the counts, filled from each row's `extras`. Sortable when it says so, by each row's `extraSort`. */
export type ExtraColumn = { id: string; label: string; sortable?: boolean };

type Compared = Pick<ReportRow, "count" | "previous">;

function changeOf(row: Compared): number | null {
    return row.previous && row.previous > 0
        ? Math.round(((row.count - row.previous) / row.previous) * 100)
        : null;
}

// The change on the previous period, as StatTile draws it: an arrow for the
// eye and words for a screen reader. "New" when there was nothing before,
// rather than an infinite percentage, and a dash when nothing compares.
export function Change({ row, previousTitle }: { row: Compared; previousTitle: string }) {
    const t = useT("dashboard");
    if (row.previous === null || (row.previous === 0 && row.count === 0)) {
        return (
            <>
                <span aria-hidden="true">—</span>
                <span className="visually-hidden">{t("noChange")}</span>
            </>
        );
    }
    if (row.previous === 0) {
        return (
            <span className="report-change" data-direction="up">
                {t.rich(
                    "newSince",
                    { previous: previousTitle },
                    { hidden: (chunks) => <span className="visually-hidden">{chunks}</span> },
                )}
            </span>
        );
    }
    const change = changeOf(row)!;
    const direction = change > 0 ? "up" : change < 0 ? "down" : "flat";
    const percent = formatPercent(t.locale, Math.abs(change) / 100);
    return (
        <span className="report-change" data-direction={direction}>
            <span aria-hidden="true">
                {direction === "up" ? "▲" : direction === "down" ? "▼" : "="} {percent}
            </span>
            <span className="visually-hidden">
                {t(direction === "flat" ? "unchangedOn" : direction === "up" ? "upOn" : "downOn", {
                    change: percent,
                    previous: previousTitle,
                })}
            </span>
        </span>
    );
}

const SORTERS: Record<string, (a: ReportRow, b: ReportRow, locale: Locale) => number> = {
    name: (a, b, locale) => a.label.localeCompare(b.label, locale),
    count: (a, b) => a.count - b.count,
    second: (a, b) => (a.second ?? -1) - (b.second ?? -1),
    share: (a, b) => a.count - b.count,
    change: (a, b) => (changeOf(a) ?? -Infinity) - (changeOf(b) ?? -Infinity),
};

/**
 * A report page's table: every row with its share and its change on
 * the previous period, a bar behind each name for its size, and the name as a
 * link that narrows the dashboard to it. Sorting is the page's own and never
 * reaches the URL; colours follow the rows, not their order, so re-sorting
 * never repaints a line in the trend above.
 */
export function ReportTable({
    caption,
    nameHeading,
    valueHeading,
    rows,
    denominator,
    previousTitle,
    filterWord,
    identifiers = false,
    secondHeading,
    extraColumns = [],
    downloadHref,
}: {
    caption: string;
    nameHeading: string;
    valueHeading: string;
    rows: ReportRow[];
    /** What each share is of. */
    denominator: number;
    /** "previous 30 days", or null to leave the change column out. */
    previousTitle: string | null;
    /** The noun a filter link names for a screen reader: "country", "browser". */
    filterWord?: string;
    /** Names are identifiers a customer typed (event names), shown in monospace. */
    identifiers?: boolean;
    /** The heading of a second count column, shown only when given. */
    secondHeading?: string;
    extraColumns?: ExtraColumn[];
    /** The table as a CSV, every row of it. */
    downloadHref?: string;
}) {
    const t = useT("dashboard");
    const tr = useT("reports");
    const locale = useLocale();
    const [sort, setSort] = useState<TableSort>({ column: "count", direction: "descending" });
    const max = Math.max(1, ...rows.map((row) => row.count));

    const sorted = [...rows].sort((a, b) => {
        const extra = sort.column.startsWith("extra:") ? sort.column.slice("extra:".length) : null;
        const order = extra
            ? (a.extraSort?.[extra] ?? -Infinity) - (b.extraSort?.[extra] ?? -Infinity)
            : SORTERS[sort.column]!(a, b, locale);
        return (
            (sort.direction === "ascending" ? order : -order) ||
            a.label.localeCompare(b.label, locale)
        );
    });
    // A page at a time; a new order starts again
    // from its first page.
    const pages = usePages(sorted);
    const sortBy = (next: TableSort) => {
        setSort(next);
        pages.onPageChange(1);
    };

    const columns: TableColumn[] = [
        { id: "name", label: nameHeading, sortable: true },
        { id: "count", label: valueHeading, numeric: true, sortable: true },
        ...(secondHeading
            ? [{ id: "second", label: secondHeading, numeric: true, sortable: true }]
            : []),
        { id: "share", label: t("share"), numeric: true, sortable: true },
        ...(previousTitle
            ? [
                  {
                      id: "change",
                      label: tr("versus", { previous: previousTitle }),
                      numeric: true,
                      sortable: true,
                  },
              ]
            : []),
        ...extraColumns.map((column) => ({
            id: `extra:${column.id}`,
            label: column.label,
            numeric: true,
            sortable: column.sortable === true,
        })),
    ];

    return (
        <div className="report-table">
            <Table
                caption={caption}
                captionHidden
                columns={columns}
                rows={pages.rows}
                rowKey={(row) => row.value}
                sort={sort}
                onSortChange={sortBy}
                cell={(row, column) => {
                    if (column === "name") {
                        return (
                            <span className="report-name">
                                {row.series ? (
                                    <span
                                        className={`chart-swatch chart-color-${row.series}`}
                                        aria-hidden="true"
                                    />
                                ) : null}
                                {row.href ? (
                                    <a href={row.href}>
                                        {row.label}
                                        {filterWord ? (
                                            <span className="visually-hidden">
                                                {t("filterToThis", { word: filterWord })}
                                            </span>
                                        ) : null}
                                    </a>
                                ) : (
                                    <span className={identifiers ? "identifier" : undefined}>
                                        {row.label}
                                    </span>
                                )}
                                {row.tag ? (
                                    <>
                                        {" "}
                                        <span className="badge report-tag">{row.tag}</span>
                                    </>
                                ) : null}
                            </span>
                        );
                    }
                    if (column.startsWith("extra:"))
                        return row.extras?.[column.slice("extra:".length)] ?? "—";
                    if (column === "count") return row.count.toLocaleString(locale);
                    if (column === "second") {
                        return row.second === null || row.second === undefined ? (
                            <>
                                <span aria-hidden="true">—</span>
                                <span className="visually-hidden">{t("notKnown")}</span>
                            </>
                        ) : (
                            row.second.toLocaleString(locale)
                        );
                    }
                    // The bar sits beside the share it draws, sized against the largest row as before.
                    if (column === "share")
                        return (
                            <span className="report-share">
                                <span className="report-share-track" aria-hidden="true">
                                    <span
                                        className="report-bar"
                                        style={{ width: `${(row.count / max) * 100}%` }}
                                    />
                                </span>
                                {shareText(row.count, denominator, t)}
                            </span>
                        );
                    return <Change row={row} previousTitle={previousTitle ?? ""} />;
                }}
            />
            <Pagination aria-label={tr("pagesOf", { list: caption })} {...pages} />
            {downloadHref ? (
                <p className="panel-note">
                    <DownloadCsv href={downloadHref} />
                </p>
            ) : null}
        </div>
    );
}
