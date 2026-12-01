import { formatPercent } from "../i18n/format.ts";
import { useLocale, useT } from "../i18n/react.tsx";
import "./charts.css";

/**
 * One headline figure, with its change against the previous period of equal
 * length when there is one to compare with. The arrow is for the eye; the words
 * beside it, visually hidden, are what a screen reader hears. A fall is drawn
 * muted rather than red: a smaller number is not an error. Where lower is
 * better (bounce rate), the fall is the one drawn as good.
 *
 * Renders a group of dt and dd, so it belongs inside a <dl>.
 */
export function StatTile({
    label,
    value,
    previous,
    note,
    period,
    format,
    compare = "percent",
    fallIsGood = false,
    missing,
}: {
    label: string;
    // null when the figure cannot be known for this range, shown as a dash.
    value: number | null;
    previous?: number | null;
    note?: string;
    period: string;
    // How the value is written; whole numbers by default.
    format?: (value: number) => string;
    // A share compares in percentage points, every other figure in percent.
    compare?: "percent" | "points";
    // Bounce rate: a fall is the good direction.
    fallIsGood?: boolean;
    // What a screen reader hears for a dash, "not available" by default.
    missing?: string;
}) {
    const locale = useLocale();
    const t = useT("dashboard");
    const change =
        value === null || previous === null || previous === undefined
            ? null
            : compare === "points"
              ? Math.round((value - previous) * 1000) / 10
              : previous > 0
                ? Math.round(((value - previous) / previous) * 100)
                : null;
    const direction = change === null ? null : change > 0 ? "up" : change < 0 ? "down" : "flat";
    const tone =
        direction === null || direction === "flat"
            ? "flat"
            : (direction === "down") === fallIsGood
              ? "good"
              : "muted";
    // Points are a number the words around it name; a percentage is written as
    // the language writes one.
    const amount =
        change === null
            ? 0
            : compare === "points"
              ? Math.abs(change)
              : formatPercent(locale, Math.abs(change) / 100);
    const shown =
        change === null ? "" : compare === "points" ? t("points", { change: amount }) : amount;
    const spoken =
        direction === "flat"
            ? "unchangedOn"
            : compare === "points"
              ? direction === "up"
                  ? "upPointsOn"
                  : "downPointsOn"
              : direction === "up"
                ? "upOn"
                : "downOn";

    return (
        <div className="stat-tile">
            <dt>{label}</dt>
            <dd className="stat-tile-value">
                {value === null ? (
                    <>
                        <span aria-hidden="true">—</span>
                        <span className="visually-hidden">{missing ?? t("notAvailable")}</span>
                    </>
                ) : format ? (
                    format(value)
                ) : (
                    value.toLocaleString(locale)
                )}
            </dd>
            {change !== null ? (
                <dd className="stat-tile-change" data-direction={direction} data-tone={tone}>
                    <span aria-hidden="true">
                        {direction === "up" ? "▲" : direction === "down" ? "▼" : "="} {shown}
                    </span>
                    <span className="visually-hidden">
                        {t(spoken, { change: amount, previous: period })}
                    </span>
                </dd>
            ) : null}
            {note ? <dd className="stat-tile-note">{note}</dd> : null}
        </div>
    );
}
