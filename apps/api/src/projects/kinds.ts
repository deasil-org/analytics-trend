// The kinds of project, and the words each is shown with.
// One place, so a fourth kind is a line here and not a hunt for every
// `kind === "web"`.

export const PROJECT_KINDS = ["web", "extension", "app"] as const;
export type ProjectKind = (typeof PROJECT_KINDS)[number];

export const isProjectKind = (value: unknown): value is ProjectKind =>
    typeof value === "string" && (PROJECT_KINDS as readonly string[]).includes(value);

const LABELS: Record<ProjectKind, "Website" | "Browser extension" | "App"> = {
    web: "Website",
    extension: "Browser extension",
    app: "App",
};

/** The badge: "Website", "Browser extension" or "App". */
export function kindLabel(kind: string): "Website" | "Browser extension" | "App" {
    return isProjectKind(kind) ? LABELS[kind] : "Website";
}

/** The same in a sentence: "website", "browser extension" or "app". */
export function kindWord(kind: string): string {
    return kindLabel(kind).toLowerCase();
}

/** A website has visitors; an extension and an app have users. */
export function peopleOf(kind: string): "visitors" | "users" {
    return kind === "extension" || kind === "app" ? "users" : "visitors";
}

/** An install is a user's first event, for every kind that has users. */
export function countsInstalls(kind: string): boolean {
    return peopleOf(kind) === "users";
}

/** An app's install is its first open, as the overview says. */
export function installsLabel(kind: string): string {
    return kind === "app" ? "Installs (first opens)" : "Installs";
}
