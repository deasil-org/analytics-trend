import type { FastifyInstance } from "fastify";
import type { ApiPlugin, ApiPluginEntry, PluginContext, PluginLog, Refusal } from "./types.ts";

// Builds the plug-ins and calls their points. Each plug-in's failure stays its
// own: logged with its name, it never stops the core or another plug-in. The
// one exception is deleting an account, where a plug-in that can't let it go
// must stop the deletion before anything is removed.

declare module "fastify" {
    interface FastifyInstance {
        /** The plug-ins this server runs (app.ts). */
        plugins: PluginHost;
    }
}

const NAME = /^[a-z][a-z0-9-]*$/;

// How long a plug-in has to answer before its answer counts as a failure: a
// plug-in that hangs must not hold up the collector, sign-up or a page any
// more than one that throws. The collector's is the shortest, since every
// batch waits on it; the hourly run's the longest, since it does real work.
// Running out of time doesn't stop the plug-in's work, only the wait for it.
export type PluginTimeouts = { collection: number; default: number; hourly: number };
const TIMEOUTS: PluginTimeouts = { collection: 1_000, default: 5_000, hourly: 10 * 60_000 };

function within<T>(work: Promise<T> | T, ms: number, point: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(new Error(`The plug-in ran out of time (${ms} ms) answering ${point}.`)),
            ms,
        );
    });
    return Promise.race([Promise.resolve(work), limit]).finally(() => clearTimeout(timer));
}

// A refusal the collector can send: a client status, and a body to send as JSON.
function sendable(refusal: Refusal): boolean {
    return (
        Number.isInteger(refusal.status) &&
        refusal.status >= 200 &&
        refusal.status <= 499 &&
        typeof refusal.body === "object" &&
        refusal.body !== null &&
        !Array.isArray(refusal.body)
    );
}

export type PluginHost = {
    ready(): Promise<void>;
    names(): string[];
    routes(app: FastifyInstance): Promise<void>;
    accountCreated(account: { id: string; name: string; createdAt: Date }): Promise<void>;
    accountDeleted(accountId: string): Promise<void>;
    loginDeleted(login: { email: string }): Promise<void>;
    collection(accountId: string, now: Date): Promise<Refusal | null>;
    memberAllowance(accountId: string): Promise<number | null>;
    hourly(now: Date): Promise<void>;
    accountViews(accountId: string): Promise<Record<string, unknown>>;
    adminAccountViews(
        accountIds: readonly string[],
    ): Promise<Record<string, Record<string, unknown>>>;
    siteFeatures(): Record<string, unknown>;
};

export function createPluginHost(
    entries: readonly ApiPluginEntry[],
    contextFor: (name: string) => PluginContext,
    log: PluginLog,
    options: { timeouts?: Partial<PluginTimeouts> } = {},
): PluginHost {
    const timeouts = { ...TIMEOUTS, ...options.timeouts };
    const timeoutOf = (point: keyof ApiPlugin) =>
        point === "collection"
            ? timeouts.collection
            : point === "hourly"
              ? timeouts.hourly
              : timeouts.default;
    const seen = new Set<string>();
    for (const { name } of entries) {
        if (!NAME.test(name))
            throw new Error(
                `The plug-in "${name}" needs a name in lowercase letters, digits and hyphens.`,
            );
        if (seen.has(name)) throw new Error(`Two plug-ins are called "${name}".`);
        seen.add(name);
    }

    let built: { name: string; plugin: ApiPlugin }[] = [];
    let building: Promise<void> | null = null;
    const failed = (name: string, point: string) => (error: unknown) =>
        log.error({ plugin: name, point, err: error }, "A plug-in failed");

    // Each plug-in's answer, or undefined where it failed or has no such point.
    async function ask<T>(
        point: keyof ApiPlugin,
        call: (plugin: ApiPlugin) => Promise<T> | T | undefined,
    ): Promise<{ name: string; answer: T | undefined; failed: boolean }[]> {
        const answers = [];
        for (const { name, plugin } of built) {
            if (!plugin[point]) continue;
            try {
                answers.push({
                    name,
                    answer: await within(call(plugin), timeoutOf(point), point),
                    failed: false,
                });
            } catch (error) {
                failed(name, point)(error);
                answers.push({ name, answer: undefined, failed: true });
            }
        }
        return answers;
    }

    return {
        ready() {
            building ??= (async () => {
                const made = [];
                for (const entry of entries)
                    made.push({
                        name: entry.name,
                        plugin: await entry.create(contextFor(entry.name)),
                    });
                built = made;
            })();
            return building;
        },
        names: () => entries.map((entry) => entry.name),
        async routes(app) {
            for (const { plugin } of built) await plugin.routes?.(app);
        },
        async accountCreated(account) {
            await ask("onAccountCreated", (plugin) => plugin.onAccountCreated?.(account));
        },
        async accountDeleted(accountId) {
            // A plug-in that can't answer in time holds the deletion back, as one that fails does.
            for (const { plugin } of built) {
                if (plugin.onAccountDeleted)
                    await within(
                        plugin.onAccountDeleted(accountId),
                        timeouts.default,
                        "onAccountDeleted",
                    );
            }
        },
        async loginDeleted(login) {
            // The login is already gone, so a plug-in's failure or hang is only logged:
            // nobody deleting their login should be held up or refused by one.
            await ask("onLoginDeleted", (plugin) => plugin.onLoginDeleted?.(login));
        },
        async collection(accountId, now) {
            for (const { name, plugin } of built) {
                if (!plugin.collection) continue;
                try {
                    const refusal = await within(
                        plugin.collection(accountId, now),
                        timeouts.collection,
                        "collection",
                    );
                    if (refusal && !sendable(refusal))
                        throw new Error(
                            `The plug-in's refusal can't be sent: status ${String(refusal.status)}.`,
                        );
                    if (refusal) return refusal;
                } catch (error) {
                    failed(name, "collection")(error);
                }
            }
            return null;
        },
        async memberAllowance(accountId) {
            const numbers = (
                await ask("memberAllowance", (plugin) => plugin.memberAllowance?.(accountId))
            )
                .map(({ answer }) => answer)
                .filter((answer): answer is number => typeof answer === "number");
            return numbers.length > 0 ? Math.min(...numbers) : null;
        },
        async hourly(now) {
            await ask("hourly", (plugin) => plugin.hourly?.(now));
        },
        async accountViews(accountId) {
            const answers = await ask("accountView", (plugin) => plugin.accountView?.(accountId));
            return Object.fromEntries(
                answers.map(({ name, answer, failed: threw }) => [name, threw ? null : answer]),
            );
        },
        async adminAccountViews(accountIds) {
            const views: Record<string, Record<string, unknown>> = Object.fromEntries(
                accountIds.map((id) => [id, {}]),
            );
            const answers = await ask("adminAccountViews", (plugin) =>
                plugin.adminAccountViews?.(accountIds),
            );
            for (const { name, answer, failed: threw } of answers) {
                for (const id of accountIds)
                    views[id]![name] = threw
                        ? null
                        : ((answer as Record<string, unknown> | undefined)?.[id] ?? null);
            }
            return views;
        },
        siteFeatures() {
            const features: Record<string, unknown> = {};
            for (const { name, plugin } of built) {
                if (!plugin.siteFeatures) continue;
                try {
                    features[name] = plugin.siteFeatures();
                } catch (error) {
                    failed(name, "siteFeatures")(error);
                }
            }
            return features;
        },
    };
}

/** The host of a build with no plug-ins: it answers at once, and needs no ready. */
export const EMPTY_HOST: PluginHost = createPluginHost([], () => ({ name: "" }) as PluginContext, {
    info: () => undefined,
    error: () => undefined,
});
