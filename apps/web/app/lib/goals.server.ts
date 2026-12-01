import { apiFetch } from "./api.ts";
import type { ProjectContext } from "./dashboard.ts";
import type { Goal } from "./goals.ts";

/** The project's goals for a goal picker: none, rather than a failed page, when they cannot be read. */
export async function loadGoals(context: ProjectContext, request: Request): Promise<Goal[]> {
    const response = await apiFetch(`${context.apiBase}/goals`, {}, request);
    if (!response.ok) return [];
    return ((await response.json()) as { goals: Goal[] }).goals;
}
