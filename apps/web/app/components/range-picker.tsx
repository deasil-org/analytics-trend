import { Button, SegmentedLinks } from "deasil-components";
import { useT, useLocalePath } from "../i18n/react.tsx";
import { parseDate } from "@internationalized/date";
import {
    Button as AriaButton,
    CalendarCell,
    CalendarGrid,
    Dialog,
    DialogTrigger,
    Heading,
    Popover,
    RangeCalendar,
} from "react-aria-components";
import { useNavigate } from "react-router";
import {
    PRESETS,
    presetLabel,
    rangeDays,
    rangeTitle,
    withScope,
    type Scope,
    type ScopeBounds,
    type ExtraParams,
} from "../lib/scope.ts";
import "./popover.css";
import "./range-picker.css";

/**
 * The range every report shows, as one segmented pill. The presets are links, so they
 * work before the page's script has loaded and each is a URL that can be
 * shared; the current one is marked. "Custom…" opens a two-month calendar
 * bounded by the project's first day and today, and goes to the chosen days
 * once both are picked. The filters and the page's own choices ride along.
 */
export function RangePicker({
    scope,
    bounds,
    path,
    extra,
}: {
    scope: Scope;
    bounds: ScopeBounds;
    path: string;
    extra?: ExtraParams;
}) {
    const t = useT("dashboard");
    const navigate = useNavigate();
    const localePath = useLocalePath();
    const { range } = scope;
    const current = (preset: (typeof PRESETS)[number]) =>
        preset === "all" ? range.kind === "all" : range.kind === "preset" && range.days === preset;
    const days = rangeDays(scope, bounds);

    return (
        // One pill: the presets, a divider, then Custom… at its end.
        <div className="range-picker">
            <SegmentedLinks
                aria-label={t("dateRange")}
                items={PRESETS.map((preset) => ({
                    href: withScope(
                        path,
                        {
                            ...scope,
                            range:
                                preset === "all"
                                    ? { kind: "all" }
                                    : { kind: "preset", days: preset },
                        },
                        extra,
                    ),
                    label: presetLabel(preset, t),
                    current: current(preset),
                }))}
            />
            <DialogTrigger>
                {/* The library's button; the calendar it opens stays drawn here on
            React Aria, as a button beside the presets rather than the
            library's labelled date field. */}
                <Button
                    variant="plain"
                    className="range-picker-custom"
                    data-active={range.kind === "custom" || undefined}
                >
                    {range.kind === "custom" ? rangeTitle(scope, t) : t("customRange")}
                </Button>
                <Popover className="ui-popover range-picker-popover" placement="bottom end">
                    <Dialog className="range-picker-dialog" aria-label={t("chooseDays")}>
                        {({ close }) => (
                            <RangeCalendar
                                aria-label={t("dateRange")}
                                visibleDuration={{ months: 2 }}
                                minValue={parseDate(bounds.first)}
                                maxValue={parseDate(bounds.today)}
                                defaultValue={{
                                    start: parseDate(days.from),
                                    end: parseDate(days.to),
                                }}
                                onChange={(chosen) => {
                                    close();
                                    navigate(
                                        localePath(
                                            withScope(
                                                path,
                                                {
                                                    ...scope,
                                                    range: {
                                                        kind: "custom",
                                                        from: chosen.start.toString(),
                                                        to: chosen.end.toString(),
                                                    },
                                                },
                                                extra,
                                            ),
                                        ),
                                    );
                                }}
                            >
                                <header className="range-picker-head">
                                    <AriaButton slot="previous" className="range-picker-step">
                                        <span aria-hidden="true">‹</span>
                                        <span className="visually-hidden">
                                            {t("previousMonth")}
                                        </span>
                                    </AriaButton>
                                    <Heading className="range-picker-heading" />
                                    <AriaButton slot="next" className="range-picker-step">
                                        <span aria-hidden="true">›</span>
                                        <span className="visually-hidden">{t("nextMonth")}</span>
                                    </AriaButton>
                                </header>
                                <div className="range-picker-months">
                                    <CalendarGrid className="range-picker-grid">
                                        {(date) => (
                                            <CalendarCell
                                                className="range-picker-cell"
                                                date={date}
                                            />
                                        )}
                                    </CalendarGrid>
                                    <CalendarGrid
                                        className="range-picker-grid"
                                        offset={{ months: 1 }}
                                    >
                                        {(date) => (
                                            <CalendarCell
                                                className="range-picker-cell"
                                                date={date}
                                            />
                                        )}
                                    </CalendarGrid>
                                </div>
                            </RangeCalendar>
                        )}
                    </Dialog>
                </Popover>
            </DialogTrigger>
        </div>
    );
}
