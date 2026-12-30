import { formatDateTime } from "./dates.ts";
import type { TwoFactorState } from "./two-factor.ts";

// What the operator pages say about email.
// The shapes mirror the API's (apps/api admin/logins.ts and send-by-hand.ts).

export type EmailState = {
    status: "sent" | "logged" | "suppressed" | "failed" | "not-recorded";
    at: string;
    error: string | null;
} | null;

export type LoginRow = {
    id: string;
    email: string;
    createdAt: string;
    emailConfirmedAt: string | null;
    isOperator: boolean;
    accounts: { name: string; role: string }[];
    confirmation: EmailState;
    reset: EmailState;
    waiting: boolean;
    twoFactor: TwoFactorState;
};

export type HistoryRow = {
    kind: string;
    outcome: string;
    late: boolean;
    error: string | null;
    operatorEmail: string | null;
    at: string;
};

export type HandResult =
    | {
          ok: true;
          outcome: "sent" | "logged" | "suppressed" | "failed";
          error: string | null;
          to: string;
      }
    | { ok: false; error: string };

export function emailStateText(state: EmailState, timeZone: string): string {
    if (!state) return "—";
    const when = formatDateTime(state.at, timeZone, "en");
    switch (state.status) {
        case "sent":
            return `Sent ${when}`;
        case "failed":
            return state.error ? `Failed ${when}: ${state.error}` : `Failed ${when}`;
        case "logged":
            return `Not sent: mail was off, ${when}`;
        case "suppressed":
            return `Not sent: address on the do-not-send list, ${when}`;
        case "not-recorded":
            // A link made before emails were recorded: nobody knows if it arrived.
            return "Not recorded";
    }
}

// Said right after an operator presses a button, so "Sent" only when a
// provider took it.
export function handResultText(result: HandResult): string {
    if (!result.ok) return result.error;
    if (result.outcome === "sent") return `Sent to ${result.to}.`;
    if (result.outcome === "logged") return "Not sent: mail is off. The link is in the server log.";
    if (result.outcome === "suppressed")
        return `Not sent: ${result.to} is on the do-not-send list.`;
    return result.error ? `The provider refused it: ${result.error}` : "Not sent.";
}

export function historyOutcomeText(row: { outcome: string; error: string | null }): string {
    if (row.outcome === "sent") return "Sent";
    if (row.outcome === "logged") return "Not sent: mail was off";
    if (row.outcome === "suppressed") return "Not sent: address on the do-not-send list";
    return row.error ? `Failed: ${row.error}` : "Failed";
}

const KINDS: Record<string, string> = {
    confirmation: "Confirmation",
    reset: "Password reset",
    invitation: "Invitation",
    "domain-request": "Domain request",
    "domain-decision": "Domain decision",
};

export function kindText(kind: string, late: boolean): string {
    const label = KINDS[kind] ?? kind;
    return late ? `${label}, with an apology` : label;
}
