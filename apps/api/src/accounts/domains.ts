import { randomBytes } from "node:crypto";
import { promises as dns } from "node:dns";
import type { AccountDomain } from "@prisma/client";
import { prisma } from "../db.ts";
import { t, type Refused } from "../i18n/locale.ts";

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
export type Normalized = { ok: true; domain: string } | ({ ok: false } & Refused);

// What an admin typed, in the one form a domain is stored and compared in:
// trimmed, lowercased, without a leading "@" or a trailing ".", and in ASCII,
// so an internationalised name and its xn-- form are the same domain.
export function normalizeDomain(input: string): Normalized {
    const value = input.trim().toLowerCase().replace(/^@/, "").replace(/\.$/, "");
    if (!value) return { ok: false, error: "enterDomain" };
    // A path, a port, a scheme or an address is not a domain, even if a URL
    // parser would find one inside it.
    if (/[\s/:?#@\\]/.test(value)) return { ok: false, error: "justTheDomain" };

    let hostname: string;
    try {
        hostname = new URL(`http://${value}`).hostname;
    } catch {
        return { ok: false, error: "justTheDomain" };
    }

    if (IPV4.test(hostname)) return { ok: false, error: "ipNotDomain" };
    if (!hostname.includes(".")) {
        return { ok: false, error: "domainNeedsDot" };
    }
    const labels = hostname.split(".");
    if (hostname.length > 253 || labels.some((label) => label.length === 0 || label.length > 63)) {
        return { ok: false, error: "justTheDomain" };
    }
    return { ok: true, domain: hostname };
}

// True when `domain` is `parent` or one of its subdomains: eng.acme.com is
// under acme.com; notacme.com is not.
export function isUnder(domain: string, parent: string): boolean {
    return domain === parent || domain.endsWith(`.${parent}`);
}

// Whether an address is inside any of an account's verified domains, judged
// by the part after its last "@".
export function isInside(email: string, domains: string[]): boolean {
    const at = email.lastIndexOf("@");
    if (at < 0) return false;
    const host = email
        .slice(at + 1)
        .trim()
        .toLowerCase();
    return domains.some((domain) => isUnder(host, domain));
}

// The External label for one address: null when the account has no verified
// domain, because with nothing to be outside of, nobody is External.
export function externalFor(email: string, domains: string[]): boolean | null {
    return domains.length === 0 ? null : !isInside(email, domains);
}

// The protected entry a domain falls under, if any. The list is a few dozen
// rows, so it is read whole and matched here rather than in SQL.
export async function protectedMatch(domain: string): Promise<string | null> {
    const rows = await prisma.protectedDomain.findMany({ select: { domain: true } });
    return rows.find((row) => isUnder(domain, row.domain))?.domain ?? null;
}

export const DNS_PREFIX = "_analyticstrend";
export const DNS_VALUE_PREFIX = "analyticstrend-verify=";
export const DNS_CHECK_INTERVAL_MS = 10_000;
export const DNS_TIMEOUT_MS = 5_000;

// Passed in rather than imported where it is used, so tests prove a record
// without a network.
export type ResolveTxt = (hostname: string) => Promise<string[][]>;
export const systemResolveTxt: ResolveTxt = (hostname) => dns.resolveTxt(hostname);

export type DomainStatus = "unverified" | "pending" | "verified" | "rejected";

export type DomainView = {
    domain: string;
    status: DomainStatus;
    method: "dns" | "approval" | null;
    dnsRecord: { name: string; value: string };
    rejectedReason: string | null;
    requestedAt: string | null;
    verifiedAt: string | null;
};

function view(row: AccountDomain): DomainView {
    return {
        domain: row.domain,
        status: row.status as DomainStatus,
        method: row.method as DomainView["method"],
        dnsRecord: {
            name: `${DNS_PREFIX}.${row.domain}`,
            value: `${DNS_VALUE_PREFIX}${row.dnsToken}`,
        },
        rejectedReason: row.rejectedReason,
        requestedAt: row.requestedAt?.toISOString() ?? null,
        verifiedAt: row.verifiedAt?.toISOString() ?? null,
    };
}

export function protectedRefusal(match: string): Refused {
    return { error: "publicProvider", params: { domain: match } };
}

/** The same, for the operator's pages, which are in English. */
export function protectedError(match: string): string {
    return t("en", "publicProvider", { domain: match });
}

export async function listDomains(accountId: string): Promise<DomainView[]> {
    const rows = await prisma.accountDomain.findMany({
        where: { accountId },
        orderBy: { createdAt: "asc" },
    });
    return rows.map(view);
}

export async function verifiedDomains(accountId: string): Promise<string[]> {
    const rows = await prisma.accountDomain.findMany({
        where: { accountId, status: "verified" },
        select: { domain: true },
        orderBy: { domain: "asc" },
    });
    return rows.map((row) => row.domain);
}

type Refusal = { ok: false; status: 400 | 404 | 409 } & Refused;

export async function addDomain(
    accountId: string,
    input: string,
    now = new Date(),
): Promise<{ ok: true; domain: DomainView } | Refusal> {
    const normalized = normalizeDomain(input);
    if (!normalized.ok)
        return { ok: false, status: 400, error: normalized.error, params: normalized.params };
    const { domain } = normalized;

    const match = await protectedMatch(domain);
    if (match) return { ok: false, status: 409, ...protectedRefusal(match) };

    const existing = await prisma.accountDomain.findUnique({
        where: { accountId_domain: { accountId, domain } },
    });
    if (existing) return { ok: false, status: 409, error: "domainOnAccount", params: { domain } };

    const row = await prisma.accountDomain.create({
        data: {
            accountId,
            domain,
            status: "unverified",
            dnsToken: randomBytes(16).toString("hex"),
            createdAt: now,
        },
    });
    return { ok: true, domain: view(row) };
}

// Puts a claim in the operator's queue. From rejected too: the admin may have
// fixed what the rejection named.
export async function requestApproval(
    accountId: string,
    domain: string,
    userId: string,
    now = new Date(),
): Promise<{ ok: true; domain: DomainView } | Refusal> {
    const where = { accountId_domain: { accountId, domain } };
    const row = await prisma.accountDomain.findUnique({ where });
    if (!row) return { ok: false, status: 404, error: "noSuchDomain" };
    if (row.status === "verified")
        return { ok: false, status: 409, error: "domainVerified", params: { domain } };
    if (row.status === "pending") {
        return { ok: false, status: 409, error: "domainPending", params: { domain } };
    }

    const updated = await prisma.accountDomain.update({
        where,
        data: {
            status: "pending",
            requestedBy: userId,
            requestedAt: now,
            rejectedReason: null,
            reviewedAt: null,
        },
    });
    return { ok: true, domain: view(updated) };
}

export type CheckResult =
    | { outcome: "verified" | "not-found" | "timeout"; domain: DomainView }
    | { outcome: "too-soon"; retryAfterSeconds: number }
    | ({ outcome: "protected" } & Refused)
    | { outcome: "missing" };

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(Object.assign(new Error("DNS lookup timed out"), { code: "ETIMEOUT" })),
            ms,
        );
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function checkDns(
    accountId: string,
    domain: string,
    resolveTxt: ResolveTxt,
    now = new Date(),
    timeoutMs = DNS_TIMEOUT_MS,
): Promise<CheckResult> {
    const where = { accountId_domain: { accountId, domain } };
    const row = await prisma.accountDomain.findUnique({ where });
    if (!row) return { outcome: "missing" };
    if (row.status === "verified") return { outcome: "verified", domain: view(row) };

    const match = await protectedMatch(row.domain);
    if (match) return { outcome: "protected", ...protectedRefusal(match) };

    // Claims the check with a conditional update, so two clicks at once cannot
    // both spend a lookup: the database decides which one is inside the window.
    const claimed = await prisma.accountDomain.updateMany({
        where: {
            accountId,
            domain,
            OR: [
                { lastCheckedAt: null },
                { lastCheckedAt: { lte: new Date(now.getTime() - DNS_CHECK_INTERVAL_MS) } },
            ],
        },
        data: { lastCheckedAt: now },
    });
    if (claimed.count === 0) {
        const waited = now.getTime() - (row.lastCheckedAt?.getTime() ?? now.getTime());
        return {
            outcome: "too-soon",
            retryAfterSeconds: Math.max(1, Math.ceil((DNS_CHECK_INTERVAL_MS - waited) / 1000)),
        };
    }

    const checked = { ...row, lastCheckedAt: now };
    let records: string[][];
    try {
        records = await withTimeout(resolveTxt(`${DNS_PREFIX}.${row.domain}`), timeoutMs);
    } catch (error) {
        // ENOTFOUND and ENODATA are "not published yet", the ordinary answer
        // while someone is still setting the record up.
        const code = (error as { code?: string }).code;
        return { outcome: code === "ETIMEOUT" ? "timeout" : "not-found", domain: view(checked) };
    }

    // DNS splits a long value into 255-byte strings; together they are one.
    const expected = `${DNS_VALUE_PREFIX}${row.dnsToken}`;
    if (!records.some((pieces) => pieces.join("").trim() === expected)) {
        return { outcome: "not-found", domain: view(checked) };
    }

    const verified = await prisma.accountDomain.update({
        where,
        data: { status: "verified", method: "dns", verifiedAt: now, rejectedReason: null },
    });
    return { outcome: "verified", domain: view(verified) };
}

export async function removeDomain(accountId: string, domain: string): Promise<boolean> {
    const result = await prisma.accountDomain.deleteMany({ where: { accountId, domain } });
    return result.count === 1;
}
