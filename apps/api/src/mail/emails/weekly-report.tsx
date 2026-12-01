import { Column, Row, Text } from "@react-email/components";
import { formatPercent, translator, type Locale } from "../../i18n/locale.ts";
import type { ProjectWeek, ReportWeek } from "../../notifications/weekly-report.ts";
import { countsInstalls } from "../../projects/kinds.ts";
import { Box, Heading, Layout, LIGHT, MONO, NoticeFooter, TextLink } from "./parts.tsx";

// The weekly report designed: a card per project, the
// same figures the text version gives, from the same ProjectWeek.

// The words and numbers both versions share, in the recipient's language:
// the text version in notifications/weekly-report.ts
// reads them from here.

/** A count as the recipient's language writes it: "1,234", "1 234". */
export const countIn = (locale: Locale, value: number) =>
    new Intl.NumberFormat(locale).format(value);

/** The week, as the recipient's language writes its days: "October 5 to October 11, 2026". */
export function weekRange(locale: Locale, week: ReportWeek): string {
    const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" });
    const dayYear = new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });
    return translator(locale, "mail")("weekly.range", {
        from: day.format(week.monday),
        to: dayYear.format(week.sunday),
    });
}

/**
 * The change on the week before, in words, or none without a week before.
 * The designed version adds an arrow and a colour, so it reads the same in
 * any mail app and to a screen reader.
 */
export function weekChange(
    current: number,
    previous: number | null,
    locale: Locale = "en",
): { direction: "up" | "down" | "same"; words: string } | null {
    if (!previous) return null;
    const t = translator(locale, "mail");
    const percent = Math.round(((current - previous) / previous) * 100);
    if (percent === 0) return { direction: "same", words: t("weekly.same") };
    const written = formatPercent(locale, Math.abs(percent) / 100);
    return percent > 0
        ? { direction: "up", words: t("weekly.up", { percent: written }) }
        : { direction: "down", words: t("weekly.down", { percent: written }) };
}

/** A project kind's name, as the dashboard shows it or, in a sentence, says it. */
export function kindName(locale: Locale, kind: string, inText = false): string {
    const known = kind === "extension" || kind === "app" ? kind : "web";
    return translator(locale, "mail")(`${inText ? "kindText" : "kind"}.${known}`);
}

/** A source's name in the report: no source is Direct, in the recipient's language. */
export const sourceName = (locale: Locale, value: string | null) =>
    value ?? translator(locale, "mail")("weekly.direct");

const label = {
    color: LIGHT.muted,
    fontSize: "11px",
    lineHeight: "16px",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    fontWeight: 600,
    margin: 0,
} as const;

const CHANGE_STYLE = {
    up: { className: "at-up", color: LIGHT.up },
    down: { className: "at-down", color: LIGHT.down },
    same: { className: "at-muted", color: LIGHT.muted },
} as const;

const ARROW = { up: "▲ ", down: "▼ ", same: "" } as const;

function Stat({
    name,
    value,
    change,
}: {
    name: string;
    value: string;
    change?: ReturnType<typeof weekChange>;
}) {
    return (
        <>
            <Text className="at-muted" style={label}>
                {name}
            </Text>
            <Text
                className="at-text"
                style={{
                    color: LIGHT.text,
                    fontSize: "26px",
                    lineHeight: "32px",
                    fontWeight: 700,
                    margin: 0,
                }}
            >
                {value}
            </Text>
            {change ? (
                <Text
                    className={CHANGE_STYLE[change.direction].className}
                    style={{
                        color: CHANGE_STYLE[change.direction].color,
                        fontSize: "13px",
                        lineHeight: "18px",
                        fontWeight: 600,
                        margin: "2px 0 0",
                    }}
                >
                    {`${ARROW[change.direction]}${change.words}`}
                </Text>
            ) : null}
        </>
    );
}

// Up to three names and their counts, as a short two-column list.
function RankedList({
    locale,
    name,
    rows,
    mono = false,
}: {
    locale: Locale;
    name: string;
    rows: { name: string; count: number }[];
    mono?: boolean;
}) {
    if (rows.length === 0) return null;
    return (
        <Box padding="14px 0 0">
            <Text className="at-muted" style={{ ...label, margin: "0 0 2px" }}>
                {name}
            </Text>
            {rows.map((row) => (
                <Row
                    key={row.name}
                    className="at-rule"
                    style={{ borderTop: `1px solid ${LIGHT.border}` }}
                >
                    <Column
                        className="at-text"
                        style={{
                            color: LIGHT.text,
                            fontSize: mono ? "13px" : "14px",
                            fontFamily: mono ? MONO : undefined,
                            padding: "6px 0",
                            wordBreak: "break-all",
                        }}
                    >
                        {row.name}
                    </Column>
                    <Column
                        className="at-text"
                        align="right"
                        style={{
                            color: LIGHT.text,
                            fontSize: "14px",
                            padding: "6px 0 6px 12px",
                            whiteSpace: "nowrap",
                        }}
                    >
                        {countIn(locale, row.count)}
                    </Column>
                </Row>
            ))}
        </Box>
    );
}

function Pill({ locale, kind }: { locale: Locale; kind: string }) {
    return (
        <span
            className="at-muted"
            style={{
                color: LIGHT.muted,
                fontSize: "12px",
                fontWeight: 500,
                border: `1px solid ${LIGHT.border}`,
                borderRadius: "999px",
                padding: "1px 8px",
                marginLeft: "6px",
                whiteSpace: "nowrap",
            }}
        >
            {kindName(locale, kind)}
        </span>
    );
}

const projectHeading = {
    color: LIGHT.text,
    fontSize: "16px",
    lineHeight: "24px",
    fontWeight: 700,
    margin: 0,
    overflowWrap: "anywhere",
} as const;

function ProjectCard({
    locale,
    project,
    url,
}: {
    locale: Locale;
    project: ProjectWeek;
    url: string;
}) {
    const t = translator(locale, "mail");
    const count = (value: number) => countIn(locale, value);
    if (project.quiet) {
        return (
            <Box padding="16px 0 0">
                <Box
                    className="at-rule"
                    style={{ border: `1px dashed ${LIGHT.border}`, borderRadius: "10px" }}
                    padding="14px 16px"
                >
                    <h2 className="at-text" style={projectHeading}>
                        {project.name} <Pill locale={locale} kind={project.kind} />
                    </h2>
                    <Text
                        className="at-muted"
                        style={{
                            color: LIGHT.muted,
                            fontSize: "13px",
                            lineHeight: "20px",
                            margin: "6px 0 0",
                        }}
                    >
                        {t("weekly.quiet")}
                    </Text>
                </Box>
            </Box>
        );
    }
    const users = countsInstalls(project.kind);
    const installs = t(project.kind === "app" ? "weekly.installsApp" : "weekly.installs");
    return (
        <Box padding="16px 0 0">
            <Box
                className="at-rule"
                style={{ border: `1px solid ${LIGHT.border}`, borderRadius: "10px" }}
                padding="16px"
            >
                <h2 className="at-text" style={projectHeading}>
                    {project.name} <Pill locale={locale} kind={project.kind} />
                </h2>
                <Box padding="12px 0 0">
                    <Row>
                        <Column
                            className="at-stat"
                            style={{ width: "50%", verticalAlign: "top", paddingRight: "12px" }}
                        >
                            <Stat
                                name={t(users ? "weekly.users" : "weekly.visitors")}
                                value={count(project.visitors)}
                                change={weekChange(
                                    project.visitors,
                                    project.previousVisitors,
                                    locale,
                                )}
                            />
                        </Column>
                        <Column className="at-stat" style={{ width: "50%", verticalAlign: "top" }}>
                            <Stat name={t("weekly.events")} value={count(project.events)} />
                        </Column>
                    </Row>
                </Box>
                {users ? (
                    <Box padding="14px 0 0">
                        <Stat
                            name={`${installs} · ${t("weekly.uninstalls")}`}
                            value={`${count(project.installs)} · ${count(project.uninstalls)}`}
                        />
                    </Box>
                ) : (
                    <RankedList
                        locale={locale}
                        name={t("weekly.topSources")}
                        rows={project.sources.map((row) => ({
                            name: sourceName(locale, row.value),
                            count: row.visitors,
                        }))}
                    />
                )}
                <RankedList
                    locale={locale}
                    name={t("weekly.topEvents")}
                    rows={project.topEvents}
                    mono
                />
                <Text style={{ margin: "14px 0 0", fontSize: "14px", fontWeight: 600 }}>
                    <TextLink href={url}>{t("weekly.open", { project: project.name })}</TextLink>
                </Text>
            </Box>
        </Box>
    );
}

export function WeeklyReportEmail(props: {
    locale: Locale;
    accountName: string;
    range: string;
    projects: ProjectWeek[];
    projectUrl: (project: ProjectWeek) => string;
    unsubscribe: string;
    preferences: string;
}) {
    const t = translator(props.locale, "mail");
    const title = t("weekly.title", { account: props.accountName });
    return (
        <Layout
            locale={props.locale}
            title={title}
            preview={t("weekly.preview", { count: props.projects.length, range: props.range })}
            footer={
                <NoticeFooter
                    because={t("weekly.because", { account: props.accountName })}
                    unsubscribe={props.unsubscribe}
                    preferences={props.preferences}
                />
            }
        >
            <Heading>{title}</Heading>
            <Text
                className="at-muted"
                style={{ color: LIGHT.muted, fontSize: "13px", lineHeight: "20px", margin: 0 }}
            >
                {`${props.range} · ${t("weekly.days")}`}
            </Text>
            {props.projects.map((project) => (
                <ProjectCard
                    key={project.id}
                    locale={props.locale}
                    project={project}
                    url={props.projectUrl(project)}
                />
            ))}
        </Layout>
    );
}
