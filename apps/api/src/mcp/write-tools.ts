import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { authorizeAccount, authorizeProject } from "../accounts/access.ts";
import type { ReportResult } from "../analytics/routes.ts";
import { createFunnel, updateFunnel } from "../funnels/change.ts";
import { createGoal, updateGoal } from "../goals/change.ts";
import { REVENUE_CURRENCIES } from "../goals/rule.ts";
import { translateError } from "../i18n/locale.ts";
import { createProject, MAX_NAME_LENGTH } from "../projects/change.ts";
import { PROJECT_KINDS } from "../projects/kinds.ts";
import type { Caller } from "../tokens/tokens.ts";
import { fromReport, refusal } from "./answers.ts";
import { dashboardLink } from "./links.ts";
import type { ToolDeps } from "./server.ts";

// The write tools. Listed for every token, so a client's tools
// never depend on which token it holds; a read token is refused here, with
// how to get one that writes. The owner's role is read on every call, so a
// member made Read stops writing at once. Nothing here deletes.

const CHANGES = {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
} as const;
const READ_ONLY_TOKEN =
    "This token can only read. Make one that can create projects and change goals and funnels under Account → Access tokens.";

const PROJECT = {
    name: z.string().describe(`1 to ${MAX_NAME_LENGTH} characters, such as Marketing site.`),
    kind: z
        .enum(PROJECT_KINDS)
        .describe(
            "web: a website; extension: a browser extension; app: an app that sends events over HTTP.",
        ),
};
const projectId = z.string().min(1).describe("A project's id, from list_projects.");
const GOAL = {
    projectId,
    name: z.string().describe("1 to 60 characters, such as Newsletter signup."),
    kind: z
        .enum(["event", "page", "screen"])
        .describe(
            "event: an event, optionally with one property; page: a website's page, from its page views; screen: an app's screen, from its screen views.",
        ),
    eventName: z
        .string()
        .optional()
        .describe(
            "For an event goal: lowercase letters, digits and underscores, such as newsletter_signup.",
        ),
    propertyKey: z
        .string()
        .optional()
        .describe(
            "For an event goal, only when this property has propertyValue. Of AnalyticsTrend's own, only $host, $file and $form.",
        ),
    propertyValue: z.string().optional().describe("Matched exactly, as text."),
    path: z
        .string()
        .optional()
        .describe(
            "For a page goal: starts with /, such as /thank-you; end with * for every page under it, such as /recipes/*.",
        ),
    screen: z
        .string()
        .optional()
        .describe(
            "For a screen goal: the screen's name as the app sends it, such as Settings; end with * for every screen starting with it, such as Settings*.",
        ),
    revenueKey: z
        .string()
        .optional()
        .describe(
            "For an event goal with revenue: the property of your own holding the amount, such as amount, in the currency's main unit (19.99). With revenueCurrency.",
        ),
    revenueCurrency: z
        .enum(REVENUE_CURRENCIES)
        .optional()
        .describe("The one currency the revenue is in. Summed as sent, never converted."),
};
const FUNNEL = {
    projectId,
    name: z.string().describe("1 to 60 characters."),
    goalIds: z
        .array(z.string())
        .describe("2 to 8 different goal ids, from list_goals, in the order people reach them."),
    window: z
        .enum(["1h", "1d", "7d"])
        .describe("How long after the first step the others still count."),
};

// The link of a thing made or changed, once the change is made: its id is in the answer.
const idOf = (result: ReportResult) =>
    String((result as { body?: { id?: unknown } }).body?.id ?? "");

export function registerWriteTools(server: McpServer, caller: Caller, deps: ToolDeps) {
    // Each write: a manage token, then its owner at Write or above in the
    // token's account, as the routes ask of a session.
    function change<Args extends { projectId: string }>(
        name: string,
        run: (project: { id: string; kind: string }, args: Args) => ReturnType<typeof createGoal>,
        link: (args: Args, result: ReportResult) => string,
    ) {
        return async (args: Args) => {
            deps.log.info(
                { tokenId: caller.tokenId, projectId: args.projectId, tool: name },
                "mcp call",
            );
            if (caller.kind !== "manage") return refusal(READ_ONLY_TOKEN);
            const access = await authorizeProject(caller.userId, args.projectId, "write");
            if (!access.ok)
                return refusal(
                    access.status === 404 ? "No such project" : translateError("en", access),
                );
            if (access.project.accountId !== caller.accountId) return refusal("No such project");
            const result = await run(access.project, args);
            return fromReport(result, link(args, result));
        };
    }

    // The tool's arguments are the route's body, less the project and the id.
    const body = <Args extends object>(args: Args, ...drop: string[]) =>
        Object.fromEntries(
            Object.entries(args).filter(([key]) => key !== "projectId" && !drop.includes(key)),
        );

    // A project belongs to the account, so its owner is checked there, at Write
    // or above, as the Projects page asks. The answer carries the write key the
    // install needs: public by design, it can only send events.
    server.registerTool(
        "create_project",
        {
            title: "Create a project",
            description:
                "Creates a project, as the Projects page does, and answers with its id and write key (public by design: it can only send events).",
            inputSchema: PROJECT,
            annotations: CHANGES,
        },
        async (args) => {
            deps.log.info({ tokenId: caller.tokenId, tool: "create_project" }, "mcp call");
            if (caller.kind !== "manage") return refusal(READ_ONLY_TOKEN);
            const access = await authorizeAccount(caller.userId, caller.accountId, "write");
            if (!access.ok) return refusal(translateError("en", access));
            const result = await createProject(caller.accountId, args, {
                userId: caller.userId,
                role: access.account.role,
            });
            // The link needs the new id, so it is built only once there is one.
            return fromReport(
                result,
                "error" in result || result.status >= 300
                    ? undefined
                    : dashboardLink(deps.appUrl, idOf(result), "setup"),
            );
        },
    );

    server.registerTool(
        "create_goal",
        {
            title: "Create a goal",
            description:
                "Creates a goal, as the Goals page does. It is counted from the last 90 days of events.",
            inputSchema: GOAL,
            annotations: CHANGES,
        },
        change(
            "create_goal",
            (project, args) => createGoal(project, body(args), deps.startFill),
            (args, result) =>
                dashboardLink(deps.appUrl, args.projectId, "goals", { goal: idOf(result) }),
        ),
    );

    server.registerTool(
        "update_goal",
        {
            title: "Change a goal",
            description:
                "Changes a goal's name or rule. A new rule restarts its history from the last 90 days; a rename does not.",
            inputSchema: {
                ...GOAL,
                goalId: z.string().min(1).describe("The goal's id, from list_goals."),
            },
            annotations: CHANGES,
        },
        change(
            "update_goal",
            (project, args: { projectId: string; goalId: string }) =>
                updateGoal(project, args.goalId, body(args, "goalId"), deps.startFill),
            (args) => dashboardLink(deps.appUrl, args.projectId, "goals", { goal: args.goalId }),
        ),
    );

    server.registerTool(
        "create_funnel",
        {
            title: "Create a funnel",
            description:
                "Creates a funnel from 2 to 8 goals, as the Funnels page does. A project has at most 10.",
            inputSchema: FUNNEL,
            annotations: CHANGES,
        },
        change(
            "create_funnel",
            (project, args) => createFunnel(project, body(args)),
            (args, result) =>
                dashboardLink(deps.appUrl, args.projectId, "funnels", { funnel: idOf(result) }),
        ),
    );

    server.registerTool(
        "update_funnel",
        {
            title: "Change a funnel",
            description: "Changes a funnel's name, steps or window.",
            inputSchema: {
                ...FUNNEL,
                funnelId: z.string().min(1).describe("The funnel's id, from list_funnels."),
            },
            annotations: CHANGES,
        },
        change(
            "update_funnel",
            (project, args: { projectId: string; funnelId: string }) =>
                updateFunnel(project, args.funnelId, body(args, "funnelId")),
            (args) =>
                dashboardLink(deps.appUrl, args.projectId, "funnels", { funnel: args.funnelId }),
        ),
    );
}
