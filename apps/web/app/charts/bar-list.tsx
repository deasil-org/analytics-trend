import { useLocale, useT } from "../i18n/react.tsx";
import { ChartFrame, type FrameStatus } from "./chart-frame.tsx";
import { shareText, topWithOthers } from "./states.ts";

// `href` makes the label a link: on the Overview, to the same page filtered
// to that row.
export type BarRow = { label: string; value: number; href?: string };

/**
 * A ranked list with a bar per row: the top five and then "N others".
 * Shares are of `total`, the whole range's count, not of the rows shown, and
 * read as counts when that total is small. The chart and its table view are
 * the same table, with and without the bars.
 */
export function BarList({
    title,
    rows,
    total,
    labelHeading,
    valueHeading,
    status = { kind: "ready" },
    bare = false,
    rest,
    filterWord,
    seeAll,
}: {
    title: string;
    rows: BarRow[];
    total: number;
    labelHeading: string;
    valueHeading: string;
    status?: FrameStatus;
    /** Just the list, for several lists sharing one panel (the Devices panel). */
    bare?: boolean;
    /** Rows the API left out of `rows`, by count and sum: they belong in "others" too. */
    rest?: { rows: number; value: number };
    /** The noun a row link names for a screen reader: "country", "browser". */
    filterWord?: string;
    /** A link to the full report, after the list. */
    seeAll?: { href: string; label: string };
}) {
    const t = useT("dashboard");
    const locale = useLocale();
    if (status.kind === "ready" && rows.length === 0 && !bare) {
        return (
            <ChartFrame title={title}>
                <p className="muted">{t("nothingYet")}</p>
            </ChartFrame>
        );
    }

    const { rows: top, others: folded } = topWithOthers(rows, (row) => row.value);
    const restRows = (folded?.rows ?? 0) + (rest?.rows ?? 0);
    const others =
        restRows > 0 ? { rows: restRows, value: (folded?.value ?? 0) + (rest?.value ?? 0) } : null;
    const max = Math.max(1, ...top.map((row) => row.value));

    const table = (withBars: boolean) => (
        <table className="bar-list">
            <caption className="visually-hidden">{title}</caption>
            <thead>
                <tr>
                    <th scope="col">{labelHeading}</th>
                    <th scope="col" className="numeric">
                        {valueHeading}
                    </th>
                    <th scope="col" className="numeric">
                        {t("share")}
                    </th>
                </tr>
            </thead>
            <tbody>
                {top.map((row) => (
                    <tr key={row.label}>
                        <th scope="row">
                            <span className="bar-list-label">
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
                                    row.label
                                )}
                            </span>
                            {withBars ? (
                                <span aria-hidden="true" className="bar-list-track">
                                    <span
                                        className="bar-list-bar"
                                        style={{ width: `${(row.value / max) * 100}%` }}
                                    />
                                </span>
                            ) : null}
                        </th>
                        <td className="numeric" data-label={valueHeading}>
                            {row.value.toLocaleString(locale)}
                        </td>
                        <td className="numeric bar-list-share" data-label={t("share")}>
                            {shareText(row.value, total, t)}
                        </td>
                    </tr>
                ))}
                {others ? (
                    <tr className="bar-list-others">
                        <th scope="row">{t("others", { count: others.rows })}</th>
                        <td className="numeric" data-label={valueHeading}>
                            {others.value.toLocaleString(locale)}
                        </td>
                        <td className="numeric bar-list-share" data-label={t("share")}>
                            {shareText(others.value, total, t)}
                        </td>
                    </tr>
                ) : null}
            </tbody>
        </table>
    );

    const foot = seeAll ? (
        <p className="bar-list-more">
            <a href={seeAll.href}>{seeAll.label}</a>
        </p>
    ) : null;

    if (bare) return table(true);
    return (
        <ChartFrame
            title={title}
            status={status}
            table={
                <>
                    {table(false)}
                    {foot}
                </>
            }
        >
            {table(true)}
            {foot}
        </ChartFrame>
    );
}
