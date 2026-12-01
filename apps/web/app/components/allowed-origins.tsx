import { Button, Checkbox, Panel, Table, Text, TextField } from "deasil-components";
import { RouteForm } from "./route-form.tsx";
import { useLocale, type Translator, useT } from "../i18n/react.tsx";
import {} from "react-router";
import { formatDateTime } from "../lib/dates.ts";
import "../styles/dashboard-pages.css";

// The Allowed domains panel on a project's Settings. The shapes mirror apps/api projects/origins.ts.

export type Warning =
    | { kind: "unlisted"; origins: string[] }
    | { kind: "refused"; origins: string[]; refused: number }
    | null;

export type SeenOrigin = {
    origin: string;
    accepted: number;
    refused: number;
    firstSeenAt: string;
    lastSeenAt: string;
    allowed: boolean;
    // The list entry that would allow it, or null when none can.
    entry: string | null;
};

export type Origins = {
    kind: string;
    allowedOrigins: string[];
    allowAnyFirefoxSafari: boolean;
    seen: SeenOrigin[];
    warning: Warning;
};

// Said wherever the list is offered, in these words: a list is a filter on
// the data, not a lock.
export function warningText(warning: NonNullable<Warning>, tp: Translator<"projects">): string {
    if (warning.kind === "unlisted") {
        return tp("warningUnlisted", {
            count: warning.origins.length,
            origins: warning.origins.join(", "),
        });
    }
    return tp("warningRefused", { count: warning.refused, origins: warning.origins.join(", ") });
}

// Shown as text, never as a link: a hostile sender chooses what goes here.
function originLabel(origin: string, tp: Translator<"projects">): string {
    if (origin === "(none)") return tp("originNone");
    if (origin === "(other)") return tp("originOther");
    if (origin === "moz-extension") return tp("originFirefox");
    if (origin === "safari-web-extension") return tp("originSafari");
    return origin.replace(/^chrome-extension:\/\//, "");
}

function Status({
    row,
    listed,
    canWrite,
}: {
    row: SeenOrigin;
    listed: boolean;
    canWrite: boolean;
}) {
    const tp = useT("projects");
    // With a list, say what it does to each origin. Without one, everything is
    // accepted, and Allow is how a list is started.
    if (listed && row.allowed) return <>{tp("allowed")}</>;
    if (row.entry && canWrite) {
        return (
            <RouteForm>
                <input type="hidden" name="intent" value="allow-origin" />
                <input type="hidden" name="origin" value={row.origin} />
                <Button
                    type="submit"
                    aria-label={tp("allowNamed", { origin: originLabel(row.origin, tp) })}
                    variant="outlined"
                >
                    {tp("allow")}
                </Button>
            </RouteForm>
        );
    }
    return <>{listed ? tp("turnedAway") : "—"}</>;
}

export function AllowedOrigins({
    origins,
    canWrite,
    timeZone,
}: {
    origins: Origins;
    canWrite: boolean;
    timeZone: string;
}) {
    const locale = useLocale();
    const tp = useT("projects");
    const extension = origins.kind === "extension";
    const title = extension ? tp("allowedExtensions") : tp("allowedDomains");
    const listed = origins.allowedOrigins.length > 0;

    return (
        <Panel heading={title} surface="raised" className="page-panel" id="allowed-origins">
            <div className="stack">
                {origins.warning ? <p role="status">{warningText(origins.warning, tp)}</p> : null}

                {listed ? <p>{tp("onlyThese")}</p> : <p>{tp("anySite")}</p>}
                <Text muted>{tp("limitText")}</Text>

                {canWrite ? (
                    <RouteForm className="stack">
                        <input type="hidden" name="intent" value="save-origins" />
                        <TextField
                            multiline
                            label={extension ? tp("extensionIdsLabel") : tp("domainsLabel")}
                            name="allowedOrigins"
                            defaultValue={origins.allowedOrigins.join("\n")}
                            description={extension ? tp("extensionIdsHint") : tp("domainsHint")}
                            className="identifier-field"
                        />
                        {extension ? (
                            <Checkbox
                                name="allowAnyFirefoxSafari"
                                defaultSelected={origins.allowAnyFirefoxSafari}
                                description={tp("firefoxSafariHint")}
                            >
                                {tp("acceptFirefoxSafari")}
                            </Checkbox>
                        ) : null}
                        <div>
                            <Button type="submit">{tp("save")}</Button>
                        </div>
                    </RouteForm>
                ) : listed ? (
                    <ul>
                        {origins.allowedOrigins.map((entry) => (
                            <li key={entry} className="identifier">
                                {entry}
                            </li>
                        ))}
                    </ul>
                ) : null}

                {origins.seen.length > 0 ? (
                    <Table
                        caption={tp("seenCaption")}
                        columns={[
                            { id: "c0", label: tp("origin") },
                            { id: "c1", label: tp("events") },
                            { id: "c2", label: tp("turnedAway") },
                            { id: "c3", label: tp("lastSeen") },
                            { id: "c4", label: tp("status") },
                        ]}
                        rows={origins.seen}
                        rowKey={(row) => String(row.origin)}
                        narrowLayout="cards"
                        cell={(row, column) => {
                            switch (column) {
                                case "c0":
                                    return (
                                        <span className="identifier">
                                            {originLabel(row.origin, tp)}
                                        </span>
                                    );
                                case "c1":
                                    return row.accepted.toLocaleString(locale);
                                case "c2":
                                    return row.refused.toLocaleString(locale);
                                case "c3":
                                    return formatDateTime(row.lastSeenAt, timeZone, locale);
                                default:
                                    return (
                                        <>
                                            <Status row={row} listed={listed} canWrite={canWrite} />
                                        </>
                                    );
                            }
                        }}
                    />
                ) : null}
            </div>
        </Panel>
    );
}
