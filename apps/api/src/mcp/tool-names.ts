// The MCP server's tools, here with no imports so the
// docs' test can hold the reference page to this list.
export const READ_TOOLS = [
    "list_projects",
    "get_overview",
    "get_breakdown",
    "get_events",
    "get_goals",
    "list_goals",
    "list_funnels",
    "get_funnel",
    "get_retention",
    "get_journeys",
    "describe_project",
    "search_docs",
    "check_install",
] as const;

export const WRITE_TOOLS = [
    "create_project",
    "create_goal",
    "update_goal",
    "create_funnel",
    "update_funnel",
] as const;
