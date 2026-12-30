import type { ApiPlugin, ApiPluginEntry, PluginContext } from "./types.ts";

// A plug-in for the core's own tests: named "example", it records every call
// it gets and answers each point with something recognisable. A test passes
// overrides to make a point throw or refuse.

export type Calls = Record<string, unknown[]>;

export function testPlugin(
    calls: Calls,
    overrides: Partial<ApiPlugin> = {},
): ApiPluginEntry & { context?: PluginContext } {
    const record = (point: string, value: unknown) => {
        (calls[point] ??= []).push(value);
    };
    const entry: ApiPluginEntry & { context?: PluginContext } = {
        name: "example",
        create(context) {
            entry.context = context;
            return {
                async routes(app) {
                    app.get("/api/example/ping", async () => ({ pong: true }));
                },
                async onAccountCreated(account) {
                    record("onAccountCreated", account);
                },
                async onAccountDeleted(accountId) {
                    record("onAccountDeleted", accountId);
                },
                async onLoginDeleted(login) {
                    record("onLoginDeleted", login);
                },
                async collection(accountId) {
                    record("collection", accountId);
                    return null;
                },
                async memberAllowance(accountId) {
                    record("memberAllowance", accountId);
                    return null;
                },
                async hourly(now) {
                    record("hourly", now);
                },
                async accountView(accountId) {
                    record("accountView", accountId);
                    return { seen: accountId };
                },
                async adminAccountViews(accountIds) {
                    record("adminAccountViews", accountIds);
                    return Object.fromEntries(accountIds.map((id) => [id, { column: id }]));
                },
                siteFeatures() {
                    return { example: true };
                },
                ...overrides,
            };
        },
    };
    return entry;
}
