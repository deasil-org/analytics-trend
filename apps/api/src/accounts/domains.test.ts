import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import {
    addDomain,
    checkDns,
    DNS_CHECK_INTERVAL_MS,
    externalFor,
    isInside,
    isUnder,
    listDomains,
    normalizeDomain,
    protectedMatch,
    removeDomain,
    requestApproval,
    verifiedDomains,
    type ResolveTxt,
} from "./domains.ts";

afterAll(async () => {
    await prisma.$disconnect();
});

describe("normalizeDomain", () => {
    it("trims, lowercases, and drops a leading @ and a trailing dot", () => {
        expect(normalizeDomain("  @Acme.COM. ")).toEqual({ ok: true, domain: "acme.com" });
    });

    it("stores an internationalised name in its ASCII form", () => {
        expect(normalizeDomain("Bücher.example")).toEqual({
            ok: true,
            domain: "xn--bcher-kva.example",
        });
    });

    it("refuses what is not a bare domain", () => {
        for (const input of [
            "",
            "localhost",
            "192.168.0.1",
            "acme.com/path",
            "bob@acme.com",
            "acme..com",
            "http://acme.com",
        ]) {
            expect(normalizeDomain(input).ok, input).toBe(false);
        }
    });

    it("refuses a domain longer than DNS allows", () => {
        expect(normalizeDomain(`${"a".repeat(60)}.`.repeat(5) + "com").ok).toBe(false);
    });
});

describe("isUnder and isInside", () => {
    it("counts a subdomain as under its parent, and a lookalike as not", () => {
        expect(isUnder("eng.acme.com", "acme.com")).toBe(true);
        expect(isUnder("acme.com", "acme.com")).toBe(true);
        expect(isUnder("notacme.com", "acme.com")).toBe(false);
    });

    it("judges an address by the part after its last @, in any case", () => {
        expect(isInside("Bob@Eng.Acme.com", ["acme.com"])).toBe(true);
        expect(isInside("bob@notacme.com", ["acme.com"])).toBe(false);
        expect(isInside("bob@acme.com.evil.example", ["acme.com"])).toBe(false);
        expect(isInside("bob@acme.co.uk", ["acme.com", "acme.co.uk"])).toBe(true);
    });

    it("labels nobody when there is no verified domain to be outside of", () => {
        expect(externalFor("bob@gmail.com", [])).toBeNull();
        expect(externalFor("bob@gmail.com", ["acme.com"])).toBe(true);
        expect(externalFor("bob@acme.com", ["acme.com"])).toBe(false);
    });
});

describe("protectedMatch", () => {
    it("finds a seeded public provider, and any subdomain of one", async () => {
        expect(await protectedMatch("gmail.com")).toBe("gmail.com");
        expect(await protectedMatch("mail.gmail.com")).toBe("gmail.com");
        expect(await protectedMatch("uol.com.br")).toBe("uol.com.br");
    });

    it("finds nothing for an ordinary company domain", async () => {
        expect(await protectedMatch("acme.com")).toBeNull();
    });
});

const NOW = new Date("2026-09-27T12:00:00.000Z");
let accountId = "";

async function cleanClaims() {
    await prisma.account.deleteMany({ where: { name: "vitest-domains" } });
}

beforeEach(async () => {
    await cleanClaims();
    accountId = (await prisma.account.create({ data: { name: "vitest-domains" } })).id;
});
afterAll(cleanClaims);

// A resolver that answers with whatever this account's token is, so a test
// can publish "the right record" without knowing the token in advance.
function publishing(pieces: (value: string) => string[][]): ResolveTxt {
    return async (hostname) => {
        const domain = hostname.replace(/^_analyticstrend\./, "");
        const row = await prisma.accountDomain.findUniqueOrThrow({
            where: { accountId_domain: { accountId, domain } },
        });
        return pieces(`analyticstrend-verify=${row.dnsToken}`);
    };
}

const nothing: ResolveTxt = async () => {
    throw Object.assign(new Error("queryTxt ENODATA"), { code: "ENODATA" });
};

describe("addDomain", () => {
    it("adds a normalised domain as unverified, with the record to publish", async () => {
        const result = await addDomain(accountId, " Acme.com ", NOW);

        expect(result).toMatchObject({
            ok: true,
            domain: { domain: "acme.com", status: "unverified", method: null },
        });
        if (!result.ok) throw new Error("unreachable");
        expect(result.domain.dnsRecord.name).toBe("_analyticstrend.acme.com");
        expect(result.domain.dnsRecord.value).toMatch(/^analyticstrend-verify=[0-9a-f]{32}$/);
    });

    it("refuses a public provider, a subdomain of one, a duplicate, and nonsense", async () => {
        await addDomain(accountId, "acme.com", NOW);

        expect(await addDomain(accountId, "gmail.com", NOW)).toEqual({
            ok: false,
            status: 409,
            error: "publicProvider",
            params: { domain: "gmail.com" },
        });
        expect(await addDomain(accountId, "mail.gmail.com", NOW)).toMatchObject({
            ok: false,
            status: 409,
        });
        expect(await addDomain(accountId, "ACME.com", NOW)).toMatchObject({
            ok: false,
            status: 409,
        });
        expect(await addDomain(accountId, "not a domain", NOW)).toMatchObject({
            ok: false,
            status: 400,
        });
    });

    it("lets two accounts claim the same domain, each on its own", async () => {
        const other = await prisma.account.create({ data: { name: "vitest-domains" } });
        expect((await addDomain(accountId, "acme.com", NOW)).ok).toBe(true);
        expect((await addDomain(other.id, "acme.com", NOW)).ok).toBe(true);
    });
});

describe("checkDns", () => {
    it("verifies when the record is published, and says so", async () => {
        await addDomain(accountId, "acme.com", NOW);

        const result = await checkDns(
            accountId,
            "acme.com",
            publishing((value) => [[value]]),
            NOW,
        );

        expect(result).toMatchObject({
            outcome: "verified",
            domain: { status: "verified", method: "dns" },
        });
        expect(await verifiedDomains(accountId)).toEqual(["acme.com"]);
    });

    it("verifies a value DNS delivered in several pieces", async () => {
        await addDomain(accountId, "acme.com", NOW);

        const result = await checkDns(
            accountId,
            "acme.com",
            publishing((value) => [["v=spf1 -all"], [value.slice(0, 20), value.slice(20)]]),
            NOW,
        );

        expect(result).toMatchObject({ outcome: "verified" });
    });

    it("answers not found for a missing or wrong record, and leaves the domain as it was", async () => {
        await addDomain(accountId, "acme.com", NOW);

        expect(await checkDns(accountId, "acme.com", nothing, NOW)).toMatchObject({
            outcome: "not-found",
        });
        const later = new Date(NOW.getTime() + DNS_CHECK_INTERVAL_MS);
        const wrong: ResolveTxt = async () => [["analyticstrend-verify=wrong"]];
        expect(await checkDns(accountId, "acme.com", wrong, later)).toMatchObject({
            outcome: "not-found",
            domain: { status: "unverified" },
        });
    });

    it("refuses a second check within ten seconds", async () => {
        await addDomain(accountId, "acme.com", NOW);
        await checkDns(accountId, "acme.com", nothing, NOW);

        expect(
            await checkDns(accountId, "acme.com", nothing, new Date(NOW.getTime() + 4_000)),
        ).toEqual({
            outcome: "too-soon",
            retryAfterSeconds: 6,
        });
    });

    it("gives up on a lookup that hangs, and says it timed out", async () => {
        await addDomain(accountId, "acme.com", NOW);
        // A 20ms limit in place of the real five seconds; faking the clock would
        // also fake the timers Prisma's connection pool runs on.
        expect(
            await checkDns(accountId, "acme.com", () => new Promise(() => {}), NOW, 20),
        ).toMatchObject({
            outcome: "timeout",
        });
    });

    it("verifies from rejected too: a rejection judges a request, not control", async () => {
        await addDomain(accountId, "acme.com", NOW);
        await prisma.accountDomain.update({
            where: { accountId_domain: { accountId, domain: "acme.com" } },
            data: { status: "rejected", rejectedReason: "no members there" },
        });

        const result = await checkDns(
            accountId,
            "acme.com",
            publishing((value) => [[value]]),
            NOW,
        );

        expect(result).toMatchObject({
            outcome: "verified",
            domain: { status: "verified", rejectedReason: null },
        });
    });
});

describe("requestApproval and removeDomain", () => {
    it("puts an unverified domain in the queue once", async () => {
        await addDomain(accountId, "acme.com", NOW);

        expect(await requestApproval(accountId, "acme.com", "u1", NOW)).toMatchObject({
            ok: true,
            domain: { status: "pending", requestedAt: NOW.toISOString() },
        });
        expect(await requestApproval(accountId, "acme.com", "u1", NOW)).toMatchObject({
            ok: false,
            status: 409,
        });
    });

    it("removes a domain in any state", async () => {
        await addDomain(accountId, "acme.com", NOW);
        await requestApproval(accountId, "acme.com", "u1", NOW);

        expect(await removeDomain(accountId, "acme.com")).toBe(true);
        expect(await listDomains(accountId)).toEqual([]);
        expect(await removeDomain(accountId, "acme.com")).toBe(false);
    });
});
