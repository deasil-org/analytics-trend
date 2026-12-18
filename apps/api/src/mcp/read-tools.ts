import { LOCALES, localeOr, translateError } from "../i18n/locale.ts";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { authorizeAccount, authorizeProject, visibleProjects } from "../accounts/access.ts";
import { reportBuilder, type ReportProject } from "../analytics/routes.ts";
import { FILTER_DIMENSIONS } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import type { Caller } from "../tokens/tokens.ts";
import { answer, fromReport, refusal } from "./answers.ts";
import { DescribeTimedOut, describeProject } from "./describe.ts";
import {
    breakdownLink,
    checkInstallLink,
    dashboardLink,
    describeProjectLink,
    journeysLink,
    projectsLink,
    scopeParams,
    type Section,
} from "./links.ts";
import { checkInstall } from "./check-install.ts";
import { APP_ONLY, BY, WEBSITE_ONLY, type By } from "./dimensions.ts";
import { hasVersions } from "../versions/has-versions.ts";
import { searchDocs } from "./search-docs.ts";
import type { ToolDeps } from "./server.ts";

// The read tools: every token may call them, and each calls
// the same builder its report route calls, with the query the dashboard
// sends, so an answer can never disagree with the screen.

const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;

const projectId = z.string().min(1).describe("A project's id, from list_projects.");
const range = z
    .enum(["7", "30", "90", "365", "all"])
    .optional()
    .describe(
        "The last 7, 30, 90 or 365 days, or all time. Default 30. Ignored when from and to are given.",
    );
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const filters = z
    .array(z.string().max(250))
    .max(FILTER_DIMENSIONS.length)
    .optional()
    .describe(
        `Filters as dimension:value, such as country:CA. Dimensions: ${FILTER_DIMENSIONS.join(", ")}.`,
    );
const SCOPE = {
    projectId,
    range,
    from: day.optional().describe("First day, YYYY-MM-DD, with to."),
    to: day.optional().describe("Last day, YYYY-MM-DD, with from."),
    filters,
};

type ScopeArgs = {
    projectId: string;
    range?: string;
    from?: string;
    to?: string;
    filters?: string[];
};

function scopeQuery(args: ScopeArgs): Record<string, unknown> {
    return {
        ...(args.range !== undefined ? { range: args.range } : {}),
        ...(args.from !== undefined ? { from: args.from } : {}),
        ...(args.to !== undefined ? { to: args.to } : {}),
        ...(args.filters?.length ? { filter: args.filters } : {}),
    };
}

const BY_NAMES = Object.keys(BY) as [By, ...By[]];
const DESCRIBE_TIMED_OUT =
    "This project holds too many events to describe in the time one answer may take, or the service is busy. Use get_events or get_breakdown for what you need, or try again later.";
const KIND_WORDS: Record<string, string> = {
    web: "a website",
    extension: "an extension",
    app: "an app",
};

export function registerReadTools(server: McpServer, caller: Caller, deps: ToolDeps) {
    // The page for a section, in the scope the tool was asked for.
    const page = (section: Section) => (args: ScopeArgs) =>
        dashboardLink(deps.appUrl, args.projectId, section, scopeParams(args));
    const logCall = (tool: string, project?: string) =>
        deps.log.info(
            { tokenId: caller.tokenId, ...(project ? { projectId: project } : {}), tool },
            "mcp call",
        );

    // A project of the token's account, which its owner can read. Another
    // account's, even one the owner belongs to, answers as one that is not there.
    async function projectFor(id: string): Promise<ReportProject | null> {
        const access = await authorizeProject(caller.userId, id, "read");
        if (!access.ok || access.project.accountId !== caller.accountId) return null;
        return access.project;
    }

    // A tool that runs one report for one project.
    function report<Args extends { projectId: string }>(
        name: string,
        path: (args: Args) => string,
        query: (args: Args) => Record<string, unknown>,
        link: (args: Args) => string,
        check?: (args: Args, project: ReportProject) => string | null,
    ) {
        return async (args: Args) => {
            logCall(name, args.projectId);
            const project = await projectFor(args.projectId);
            if (!project) return refusal("No such project");
            const refused = check?.(args, project);
            if (refused) return refusal(refused);
            return fromReport(await reportBuilder(path(args))(project, query(args)), link(args));
        };
    }

    server.registerTool(
        "list_projects",
        {
            title: "List projects",
            description:
                "The projects in this token's account that its member can see, each with its id, name, kind (web, extension or app) and whether it has versions (a Versions report, and by: version), and your role there.",
            annotations: READ_ONLY,
        },
        async () => {
            logCall("list_projects");
            const access = await authorizeAccount(caller.userId, caller.accountId, "read");
            if (!access.ok) return refusal(translateError("en", access));
            const projects = await prisma.project.findMany({
                where: visibleProjects(access.account, caller.userId),
                select: { id: true, name: true, kind: true, versionsSeenAt: true },
                orderBy: { createdAt: "asc" },
            });
            return answer(
                {
                    role: access.account.role,
                    projects: projects.map(({ versionsSeenAt, ...project }) => ({
                        ...project,
                        hasVersions: hasVersions(project.kind, versionsSeenAt),
                        link: dashboardLink(deps.appUrl, project.id, ""),
                    })),
                },
                projectsLink(deps.appUrl),
            );
        },
    );

    server.registerTool(
        "get_overview",
        {
            title: "Overview",
            description:
                "The headline numbers for a range: visitors or users, events, new visitors (installs, for an extension), and visitors by day. For a website, also visits, bounce rate and average visit duration, with the previous period.",
            inputSchema: SCOPE,
            annotations: READ_ONLY,
        },
        report<ScopeArgs>("get_overview", () => "overview", scopeQuery, page("")),
    );

    server.registerTool(
        "get_breakdown",
        {
            title: "Breakdown",
            description:
                "Visitors by one dimension: pages, entry_pages (websites), screens, first_screens (apps), channel, source, medium, campaign, content, term (the tags of the landing link), referrer, country, region (with a country: filter), browser, os, device, language or version (the app's version, as sent; by version, newest names the version first seen latest). Every row, plus the folded rest. With goalId, each row's conversions and conversion rate. For a website by channel, source, medium, campaign, content, term, referrer or entry_pages, each row also has its visits, bounce rate and average visit duration (null under 5 visits).",
            inputSchema: {
                ...SCOPE,
                by: z.enum(BY_NAMES),
                goalId: z
                    .string()
                    .optional()
                    .describe("A goal's id, from list_goals, for its conversion columns."),
            },
            annotations: READ_ONLY,
        },
        report(
            "get_breakdown",
            (args) =>
                args.by === "pages" ? "pages" : args.by === "screens" ? "screens" : "breakdown",
            (args) => ({
                ...scopeQuery(args),
                ...(BY[args.by] ? { dimension: BY[args.by] } : {}),
                ...(args.goalId ? { goal: args.goalId } : {}),
            }),
            (args) => breakdownLink(deps.appUrl, args),
            (args, project) => {
                if (project.kind !== "web" && WEBSITE_ONLY.has(args.by)) {
                    return `Pages, sources and referrals are reports for websites, and this project is ${KIND_WORDS[project.kind] ?? "not a website"}.`;
                }
                if (project.kind !== "app" && APP_ONLY.has(args.by)) {
                    return `Screens and first screens are reports for apps, and this project is ${KIND_WORDS[project.kind] ?? "not an app"}.`;
                }
                // Said, not ignored, so an AI does not report a goal's conversions as missing.
                if (args.by === "pages" && args.goalId) {
                    return "The Pages report has no goal columns. Use by: entry_pages for conversions by the page each visit began on.";
                }
                if (args.by === "screens" && args.goalId) {
                    return "The Screens report has no goal columns. Use by: first_screens for conversions by the screen each day began on.";
                }
                return null;
            },
        ),
    );

    server.registerTool(
        "get_events",
        {
            title: "Events",
            description:
                "Every event name the project received in the range, with its count, share and previous count.",
            inputSchema: SCOPE,
            annotations: READ_ONLY,
        },
        report<ScopeArgs>("get_events", () => "events", scopeQuery, page("events")),
    );

    server.registerTool(
        "get_goals",
        {
            title: "Goals",
            description:
                "Every goal with its conversions, completions, conversion rate and previous conversions for the range.",
            inputSchema: SCOPE,
            annotations: READ_ONLY,
        },
        report<ScopeArgs>("get_goals", () => "goals/report", scopeQuery, page("goals")),
    );

    server.registerTool(
        "list_goals",
        {
            title: "List goals",
            description:
                "Every goal's id, name and rule (an event, an event with one property, or a page), and whether it is still being counted.",
            inputSchema: { projectId },
            annotations: READ_ONLY,
        },
        report(
            "list_goals",
            () => "goals",
            () => ({}),
            (args) => dashboardLink(deps.appUrl, args.projectId, "goals"),
        ),
    );

    server.registerTool(
        "list_funnels",
        {
            title: "List funnels",
            description: "Every funnel's id, name, steps (goal ids, in order) and window.",
            inputSchema: { projectId },
            annotations: READ_ONLY,
        },
        report(
            "list_funnels",
            () => "funnels",
            () => ({}),
            (args) => dashboardLink(deps.appUrl, args.projectId, "funnels"),
        ),
    );

    server.registerTool(
        "get_funnel",
        {
            title: "Funnel",
            description:
                "A funnel's steps for the range: how many visitors reached each after the one before, within its window. A step reached by fewer than 5 visitors is withheld, with no count.",
            inputSchema: {
                ...SCOPE,
                funnelId: z.string().min(1).describe("A funnel's id, from list_funnels."),
            },
            annotations: READ_ONLY,
        },
        report(
            "get_funnel",
            () => "funnels/report",
            (args) => ({ ...scopeQuery(args), funnel: args.funnelId }),
            (args) =>
                dashboardLink(deps.appUrl, args.projectId, "funnels", {
                    funnel: args.funnelId,
                    ...scopeParams(args),
                }),
        ),
    );

    server.registerTool(
        "get_retention",
        {
            title: "Retention",
            description:
                "Weekly cohorts: of the visitors first seen in each week, how many came back in each week after. Filters apply; ranges do not.",
            inputSchema: { projectId, filters },
            annotations: READ_ONLY,
        },
        report(
            "get_retention",
            () => "retention",
            (args) => (args.filters?.length ? { filter: args.filters } : {}),
            (args) =>
                dashboardLink(deps.appUrl, args.projectId, "retention", {
                    filter: args.filters?.length ? args.filters : undefined,
                }),
        ),
    );

    server.registerTool(
        "get_journeys",
        {
            title: "Journeys",
            description:
                "What visitors do in sequence, as visits (30 minutes idle ends one), 3 to 8 steps (5 by default): from each visit's entry, after a step, or before a step or goal. Each column's top steps (3 to 10, 6 by default) and Other, how many ended there, and the moves between columns. Anything reached by fewer than 5 visits is withheld. Counted from the last 90 days of raw events.",
            inputSchema: {
                ...SCOPE,
                mode: z
                    .enum(["entry", "after", "before"])
                    .default("entry")
                    .describe(
                        "entry: from each visit's first step; after or before a step or goal.",
                    ),
                step: z
                    .string()
                    .max(200)
                    .optional()
                    .describe(
                        "A page path such as /pricing, or an event name such as signup, to start after or end before.",
                    ),
                goalId: z
                    .string()
                    .optional()
                    .describe("A goal from list_goals, instead of a step."),
                through: z
                    .array(z.string().max(200))
                    .max(8)
                    .optional()
                    .describe(
                        "Steps chosen column by column, narrowing the columns that follow (for before, the ones that lead up). An empty string skips a column.",
                    ),
                pagesOnly: z.boolean().optional().describe("Websites: page views only."),
                screensOnly: z.boolean().optional().describe("Apps: screen views only."),
                depth: z
                    .number()
                    .int()
                    .min(3)
                    .max(8)
                    .optional()
                    .describe("How many columns, 3 to 8. 5 by default."),
                rows: z
                    .number()
                    .int()
                    .min(3)
                    .max(10)
                    .optional()
                    .describe("How many steps per column before Other, 3 to 10. 6 by default."),
                hide: z
                    .array(z.string().min(1).max(200))
                    .max(20)
                    .optional()
                    .describe(
                        "Steps to leave out of every visit before it is read, so the next step moves up.",
                    ),
            },
            annotations: READ_ONLY,
        },
        report(
            "get_journeys",
            () => "journeys",
            (args) => ({
                ...scopeQuery(args),
                mode: args.mode,
                ...(args.depth ? { depth: String(args.depth) } : {}),
                ...(args.rows ? { rows: String(args.rows) } : {}),
                ...(args.hide?.length ? { hide: args.hide } : {}),
                ...(args.step ? { step: args.step } : {}),
                ...(args.goalId ? { goal: args.goalId } : {}),
                ...(args.through?.length ? { through: args.through } : {}),
                ...(args.pagesOnly || args.screensOnly ? { pages: "1" } : {}),
            }),
            (args) => journeysLink(deps.appUrl, args),
        ),
    );

    server.registerTool(
        "describe_project",
        {
            title: "Describe a project",
            description:
                "What data the project has: its events with their property keys and the values at least 5 visitors sent, its goals and funnels, and what get_breakdown can use. Call it before querying a project you do not know.",
            inputSchema: { projectId },
            annotations: READ_ONLY,
        },
        async (args) => {
            logCall("describe_project", args.projectId);
            const project = await projectFor(args.projectId);
            if (!project) return refusal("No such project");
            const row = await prisma.project.findUnique({
                where: { id: project.id },
                select: { name: true, versionsSeenAt: true, storage: true },
            });
            if (!row) return refusal("No such project");
            const { storage, ...described } = row;
            try {
                return answer(
                    {
                        ...(await describeProject({ ...project, ...described }, new Date())),
                        // A website's Storage setting: on keeps a random ID in the
                        // browser; off counts each visitor for one day only.
                        ...(project.kind === "web" ? { storage: storage ? "on" : "off" } : {}),
                    },
                    describeProjectLink(deps.appUrl, project.id),
                );
            } catch (error) {
                if (error instanceof DescribeTimedOut) return refusal(DESCRIBE_TIMED_OUT);
                throw error;
            }
        },
    );

    server.registerTool(
        "search_docs",
        {
            title: "Search the docs",
            description:
                "Search AnalyticsTrend's guides and reference for how to install, send events, set goals and funnels, and connect. Answers the 5 best sections with links.",
            inputSchema: {
                query: z.string().min(1).max(200).describe("What to look for, in a few words."),
                language: z
                    .enum(LOCALES)
                    .optional()
                    .describe("The docs' language. The language of the caller's login by default."),
            },
            annotations: READ_ONLY,
        },
        async (args) => {
            logCall("search_docs");
            const language =
                args.language ??
                localeOr(
                    (
                        await prisma.user.findUnique({
                            where: { id: caller.userId },
                            select: { locale: true },
                        })
                    )?.locale,
                );
            return answer({ results: searchDocs(args.query, language, deps.appUrl) });
        },
    );

    server.registerTool(
        "check_install",
        {
            title: "Check install",
            description:
                "Whether events arrived in the last few minutes, and which: for checking tracking you have just added. Event names and counts only.",
            inputSchema: {
                projectId,
                minutes: z
                    .number()
                    .int()
                    .min(1)
                    .max(60)
                    .default(5)
                    .describe("How many minutes back, 1 to 60. Default 5."),
            },
            annotations: READ_ONLY,
        },
        async (args: { projectId: string; minutes: number }) => {
            logCall("check_install", args.projectId);
            const project = await projectFor(args.projectId);
            if (!project) return refusal("No such project");
            const locale = async () =>
                localeOr(
                    (
                        await prisma.user.findUnique({
                            where: { id: caller.userId },
                            select: { locale: true },
                        })
                    )?.locale,
                );
            const result = await checkInstall(project, args.minutes, new Date(), {
                appUrl: deps.appUrl,
                locale,
            });
            return answer(result, checkInstallLink(deps.appUrl, args.projectId));
        },
    );
}
