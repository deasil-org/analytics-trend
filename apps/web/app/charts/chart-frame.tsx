import type { Locale } from "../i18n/locales.ts";
import { useT } from "../i18n/react.tsx";
import { useState } from "react";
import { ToggleButton } from "react-aria-components";
import { Button, EmptyState, Link, LinkButton, Panel, Skeleton } from "deasil-components";
import { Radio } from "lucide-react";
import "./charts.css";

/**
 * Where a chart's data stands. "ready" draws the chart; every other state
 * replaces it outright, so there are never empty axes to squint at.
 */
export type FrameStatus =
    | { kind: "ready" }
    | { kind: "loading" }
    | { kind: "error"; message: string; onRetry?: () => void }
    | { kind: "first-run"; installHref: string }
    | { kind: "no-match"; people: string; filters: string[]; range: string; clearHref: string };

// "A, B, and C": the filters named in one sentence, joined as the language joins them.
function andList(items: string[], locale: Locale): string {
    return new Intl.ListFormat(locale, { type: "conjunction" }).format(items);
}

/**
 * The panel every chart shares: its title, the state it is in, and the switch
 * between the chart and a real table of the same numbers. That switch is the
 * requirement analytics products most often skip, and the one that most decides
 * whether a chart is usable with a screen reader.
 */
export function ChartFrame({
    title,
    status = { kind: "ready" },
    table,
    actions,
    note,
    children,
}: {
    title: string;
    status?: FrameStatus;
    table?: React.ReactNode;
    // The chart's own choices, such as Journeys' Bars or Cards, beside the
    // Table switch in the title bar.
    actions?: React.ReactNode;
    // A line under the chart, such as why imported history is left out.
    note?: string;
    children?: React.ReactNode;
}) {
    const t = useT("dashboard");
    const [showTable, setShowTable] = useState(false);

    const tableSwitch = status.kind === "ready" && table;
    return (
        // The switch sits in the title bar, where the eye looks for what a panel
        // offers, and says in its pressed state which view is showing.
        <Panel
            heading={title}
            className="chart-frame"
            actions={
                actions || tableSwitch ? (
                    <>
                        {actions ? <div className="chart-actions">{actions}</div> : null}
                        {tableSwitch ? (
                            <ToggleButton
                                className="chart-switch"
                                isSelected={showTable}
                                onChange={setShowTable}
                                aria-label={t("showAsTable", { title })}
                            >
                                <svg
                                    aria-hidden="true"
                                    focusable="false"
                                    width="14"
                                    height="14"
                                    viewBox="0 0 16 16"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                >
                                    <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
                                    <path d="M2 6.5h12M2 10h12M6.5 6.5v7" />
                                </svg>
                                {t("table")}
                            </ToggleButton>
                        ) : null}
                    </>
                ) : undefined
            }
        >
            <div className="chart-body">
                {status.kind === "loading" ? (
                    <Skeleton lines={3} height="160px" />
                ) : status.kind === "error" ? (
                    <div className="chart-error" role="alert">
                        <p>{status.message}</p>
                        {status.onRetry ? (
                            <Button variant="outlined" onPress={status.onRetry}>
                                {t("tryAgain")}
                            </Button>
                        ) : null}
                    </div>
                ) : status.kind === "first-run" ? (
                    <EmptyState
                        icon={Radio}
                        className="empty-waiting"
                        title={t("listening")}
                        description={t("appearsSoon")}
                        action={
                            <LinkButton href={status.installHref}>{t("checkInstall")}</LinkButton>
                        }
                    />
                ) : status.kind === "no-match" ? (
                    <EmptyState
                        title={t("noMatchTitle")}
                        description={t("noMatch", {
                            people: status.people,
                            filters: andList(status.filters, t.locale),
                            range: status.range,
                        })}
                        action={<Link href={status.clearHref}>{t("clearFilters")}</Link>}
                    />
                ) : (
                    <>{showTable ? table : children}</>
                )}
            </div>
            {note ? <p className="chart-note muted">{note}</p> : null}
        </Panel>
    );
}
