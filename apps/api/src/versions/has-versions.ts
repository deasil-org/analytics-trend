// Which projects offer Versions: an app or an extension
// always, since both ship releases; a website once it has sent a version, so a
// site that never sends one sees no empty report.
export function hasVersions(kind: string, versionsSeenAt: Date | null): boolean {
    return kind === "app" || kind === "extension" || versionsSeenAt !== null;
}
