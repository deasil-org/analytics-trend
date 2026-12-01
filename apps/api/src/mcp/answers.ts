import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { ReportResult } from "../analytics/routes.ts";
import { translateError } from "../i18n/locale.ts";

// How a tool answers: the route's own JSON, as structured
// content and as text for clients that read text alone; an error carries the
// route's own message, so the AI can explain it or correct its request.

// A link to the dashboard page showing the same numbers goes in the structured
// content, and ends the text, so a client that reads text alone still has it.
export function answer(body: unknown, link?: string): CallToolResult {
    const structured = (link ? { ...(body as Record<string, unknown>), link } : body) as Record<
        string,
        unknown
    >;
    const text = link
        ? `${JSON.stringify(structured)}\n\nOpen in the dashboard: ${link}`
        : JSON.stringify(structured);
    return { structuredContent: structured, content: [{ type: "text", text }] };
}

export function refusal(error: string): CallToolResult {
    return { isError: true, content: [{ type: "text", text: error }] };
}

const SOURCE_NAMES: Record<string, string> = {
    ga4: "Google Analytics",
    plausible: "Plausible",
    fathom: "Fathom",
};

// The days an answer counts that came from another tool, said plainly, as the
// dashboard shades them: an AI otherwise reads summed
// daily totals as distinct visitors.
function importedNote(body: unknown): string | null {
    const { imported, importedHidden } = (body ?? {}) as {
        imported?: { source: string; from: string; to: string }[];
        importedHidden?: boolean;
    };
    if (imported && imported.length > 0) {
        return imported
            .map(
                (span) =>
                    `Days ${span.from} to ${span.to} were imported from ${SOURCE_NAMES[span.source] ?? span.source}: daily totals added up, so visitors over several of those days read higher than distinct visitors.`,
            )
            .join(" ");
    }
    return importedHidden
        ? "Imported days were left out: a filter is set, and imported totals cannot be split by it."
        : null;
}

// An AI reads the answer, in English, as the developers' errors are.
export function fromReport(result: ReportResult, link?: string): CallToolResult {
    if ("error" in result) return refusal(translateError("en", result));
    if (result.status >= 200 && result.status < 300) {
        const note = importedNote(result.body);
        if (!note) return answer(result.body, link);
        const answered = answer(
            { ...(result.body as Record<string, unknown>), importedNote: note },
            link,
        );
        const first = answered.content[0] as { type: "text"; text: string };
        return { ...answered, content: [{ type: "text", text: `${first.text}\n\n${note}` }] };
    }
    const error = (result.body as { error?: unknown } | null)?.error;
    return refusal(typeof error === "string" ? error : "That could not be answered.");
}
