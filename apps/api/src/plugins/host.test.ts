import { describe, expect, it } from "vitest";
import { createPluginHost, EMPTY_HOST } from "./host.ts";
import type { ApiPlugin, ApiPluginEntry, PluginContext } from "./types.ts";

// The host keeps each plug-in's failures its own: the core and the other
// plug-ins carry on, and the failure is logged with the plug-in's name.

function recordingLog() {
    const errors: { details: object; message: string }[] = [];
    return {
        errors,
        log: {
            info: () => undefined,
            error: (details: object, message: string) => void errors.push({ details, message }),
        },
    };
}
const contextFor = (name: string) => ({ name }) as PluginContext;
const entry = (name: string, plugin: ApiPlugin, created?: { count: number }): ApiPluginEntry => ({
    name,
    create: async () => {
        if (created) created.count += 1;
        return plugin;
    },
});
const boom = async () => {
    throw new Error("boom");
};

async function hostOf(...entries: ApiPluginEntry[]) {
    const { log, errors } = recordingLog();
    const host = createPluginHost(entries, contextFor, log);
    await host.ready();
    return { host, errors };
}

describe("the list of plug-ins", () => {
    it("refuses a name that isn't lowercase with hyphens", () => {
        expect(() =>
            createPluginHost([entry("Not_OK", {})], contextFor, recordingLog().log),
        ).toThrow(/Not_OK/);
    });

    it("refuses a name used twice", () => {
        expect(() =>
            createPluginHost([entry("one", {}), entry("one", {})], contextFor, recordingLog().log),
        ).toThrow(/one/);
    });

    it("makes each plug-in once, however often ready is awaited", async () => {
        const created = { count: 0 };
        const host = createPluginHost([entry("one", {}, created)], contextFor, recordingLog().log);
        await Promise.all([host.ready(), host.ready()]);
        await host.ready();
        expect(created.count).toBe(1);
        expect(host.names()).toEqual(["one"]);
    });

    it("gives each plug-in the context named for it", async () => {
        const seen: string[] = [];
        const host = createPluginHost(
            [
                { name: "one", create: (context) => (seen.push(context.name), {}) },
                { name: "two", create: (context) => (seen.push(context.name), {}) },
            ],
            contextFor,
            recordingLog().log,
        );
        await host.ready();
        expect(seen).toEqual(["one", "two"]);
    });
});

describe("collection", () => {
    it("takes the first refusal, in list order", async () => {
        const { host } = await hostOf(
            entry("one", { collection: async () => null }),
            entry("two", { collection: async () => ({ status: 402, body: { error: "two" } }) }),
            entry("three", {
                collection: async () => ({ status: 202, body: { filtered: "three" } }),
            }),
        );
        expect(await host.collection("a1", new Date())).toEqual({
            status: 402,
            body: { error: "two" },
        });
    });

    it("counts a plug-in that throws as no refusal, and logs it", async () => {
        const { host, errors } = await hostOf(
            entry("one", { collection: boom }),
            entry("two", { collection: async () => null }),
        );
        expect(await host.collection("a1", new Date())).toBeNull();
        expect(errors[0]?.details).toMatchObject({ plugin: "one" });
    });
});

describe("the allowance of members", () => {
    it("is the smallest given, or none", async () => {
        const { host } = await hostOf(
            entry("one", { memberAllowance: async () => 5 }),
            entry("two", { memberAllowance: async () => 2 }),
            entry("three", { memberAllowance: async () => null }),
        );
        expect(await host.memberAllowance("a1")).toBe(2);
        expect(
            await (
                await hostOf(entry("one", { memberAllowance: async () => null }))
            ).host.memberAllowance("a1"),
        ).toBeNull();
    });

    it("counts a plug-in that throws as none", async () => {
        const { host, errors } = await hostOf(
            entry("one", { memberAllowance: boom }),
            entry("two", { memberAllowance: async () => 3 }),
        );
        expect(await host.memberAllowance("a1")).toBe(3);
        expect(errors).toHaveLength(1);
    });
});

describe("calls that tell", () => {
    it("tells every plug-in of a new account, past one that throws", async () => {
        const told: string[] = [];
        const { host, errors } = await hostOf(
            entry("one", { onAccountCreated: boom }),
            entry("two", { onAccountCreated: async (account) => void told.push(account.id) }),
        );
        await host.accountCreated({ id: "a1", name: "A", createdAt: new Date() });
        expect(told).toEqual(["a1"]);
        expect(errors[0]?.details).toMatchObject({ plugin: "one" });
    });

    it("runs every plug-in's hour, past one that throws", async () => {
        const ran: string[] = [];
        const { host, errors } = await hostOf(
            entry("one", { hourly: boom }),
            entry("two", { hourly: async () => void ran.push("two") }),
        );
        await host.hourly(new Date());
        expect(ran).toEqual(["two"]);
        expect(errors).toHaveLength(1);
    });

    it("stops at the first plug-in that can't let an account go, and says so", async () => {
        const told: string[] = [];
        const { host } = await hostOf(
            entry("one", { onAccountDeleted: async (id) => void told.push(`one:${id}`) }),
            entry("two", { onAccountDeleted: boom }),
            entry("three", { onAccountDeleted: async (id) => void told.push(`three:${id}`) }),
        );
        await expect(host.accountDeleted("a1")).rejects.toThrow("boom");
        expect(told).toEqual(["one:a1"]);
    });
});

describe("a login deleted", () => {
    it("tells each plug-in, and logs the one that fails by name without stopping the rest", async () => {
        const told: string[] = [];
        const { host, errors } = await hostOf(
            entry("one", { onLoginDeleted: async ({ email }) => void told.push(`one:${email}`) }),
            entry("two", { onLoginDeleted: boom }),
            entry("three", {
                onLoginDeleted: async ({ email }) => void told.push(`three:${email}`),
            }),
            entry("four", {}),
        );
        await expect(host.loginDeleted({ email: "a@x.test" })).resolves.toBeUndefined();
        expect(told).toEqual(["one:a@x.test", "three:a@x.test"]);
        expect(errors).toHaveLength(1);
        expect(errors[0]?.details).toMatchObject({ plugin: "two", point: "onLoginDeleted" });
    });
});

describe("views", () => {
    it("keys each plug-in's view by its name, null for one that throws", async () => {
        const { host, errors } = await hostOf(
            entry("one", { accountView: async (id) => ({ id }) }),
            entry("two", { accountView: boom }),
            entry("three", {}),
        );
        expect(await host.accountViews("a1")).toEqual({ one: { id: "a1" }, two: null });
        expect(errors).toHaveLength(1);
    });

    it("asks each plug-in once for the operator's whole list", async () => {
        const asked: (readonly string[])[] = [];
        const { host } = await hostOf(
            entry("one", {
                adminAccountViews: async (ids) => {
                    asked.push(ids);
                    return Object.fromEntries(ids.map((id) => [id, `view of ${id}`]));
                },
            }),
            entry("two", { adminAccountViews: boom }),
        );
        expect(await host.adminAccountViews(["a1", "a2"])).toEqual({
            a1: { one: "view of a1", two: null },
            a2: { one: "view of a2", two: null },
        });
        expect(asked).toEqual([["a1", "a2"]]);
    });

    it("gathers the site's features by plug-in", async () => {
        const { host } = await hostOf(
            entry("one", { siteFeatures: () => ({ shop: true }) }),
            entry("two", {}),
        );
        expect(host.siteFeatures()).toEqual({ one: { shop: true } });
    });
});

describe("with no plug-ins", () => {
    it("answers nothing, with no ready needed", async () => {
        expect(await EMPTY_HOST.collection("a1", new Date())).toBeNull();
        expect(await EMPTY_HOST.memberAllowance("a1")).toBeNull();
        expect(await EMPTY_HOST.accountViews("a1")).toEqual({});
        expect(await EMPTY_HOST.adminAccountViews(["a1"])).toEqual({ a1: {} });
        expect(EMPTY_HOST.siteFeatures()).toEqual({});
        expect(EMPTY_HOST.names()).toEqual([]);
        await EMPTY_HOST.accountCreated({ id: "a1", name: "A", createdAt: new Date() });
        await EMPTY_HOST.accountDeleted("a1");
        await EMPTY_HOST.loginDeleted({ email: "a@x.test" });
        await EMPTY_HOST.hourly(new Date());
    });
});

describe("a plug-in that hangs", () => {
    const never = () => new Promise<never>(() => undefined);
    const quick = { collection: 20, default: 20, hourly: 20 };
    async function hangingHost(plugin: ApiPlugin) {
        const { log, errors } = recordingLog();
        const host = createPluginHost(
            [
                entry("slow", plugin),
                entry("fine", { accountView: async () => "fine", hourly: async () => undefined }),
            ],
            contextFor,
            log,
            { timeouts: quick },
        );
        await host.ready();
        return { host, errors };
    }

    it("refuses no events once its time is up", async () => {
        const { host, errors } = await hangingHost({ collection: never });
        expect(await host.collection("a1", new Date())).toBeNull();
        expect(errors[0]?.details).toMatchObject({ plugin: "slow", point: "collection" });
    });

    it("gives no view, sets no allowance and holds up no new account", async () => {
        const { host } = await hangingHost({
            accountView: never,
            memberAllowance: never,
            onAccountCreated: never,
            adminAccountViews: never,
            hourly: never,
        });
        expect(await host.accountViews("a1")).toEqual({ slow: null, fine: "fine" });
        expect(await host.memberAllowance("a1")).toBeNull();
        await host.accountCreated({ id: "a1", name: "A", createdAt: new Date() });
        expect(await host.adminAccountViews(["a1"])).toEqual({ a1: { slow: null } });
        await host.hourly(new Date());
    });

    it("does not hold up a login's deletion", async () => {
        const { host, errors } = await hangingHost({ onLoginDeleted: never });
        await expect(host.loginDeleted({ email: "a@x.test" })).resolves.toBeUndefined();
        expect(errors[0]?.details).toMatchObject({ plugin: "slow", point: "onLoginDeleted" });
    });

    it("holds a deletion back", async () => {
        const { host } = await hangingHost({ onAccountDeleted: never });
        await expect(host.accountDeleted("a1")).rejects.toThrow(/time/);
    });
});

describe("a refusal the collector can't send", () => {
    it.each([[0], [99], [500], [1000], [402.5]])(
        "with status %s counts as none, and is logged",
        async (status) => {
            const { host, errors } = await hostOf(
                entry("odd", { collection: async () => ({ status, body: {} }) }),
            );
            expect(await host.collection("a1", new Date())).toBeNull();
            expect(errors[0]?.details).toMatchObject({ plugin: "odd" });
        },
    );

    it("with a body that isn't an object counts as none", async () => {
        const { host } = await hostOf(
            entry("odd", { collection: async () => ({ status: 402, body: "no" as never }) }),
        );
        expect(await host.collection("a1", new Date())).toBeNull();
    });
});
