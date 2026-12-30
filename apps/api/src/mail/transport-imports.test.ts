import { expect, it, vi } from "vitest";

// The commands that send mail are imported by other files for their messages
// and helpers. Those files must not load the build's plug-ins along with them:
// only a command's entry point, which may send, reads the plug-in list.

const loaded = vi.hoisted(() => ({ plugins: false }));
vi.mock("../plugins.ts", () => {
    loaded.plugins = true;
    return { plugins: [] };
});

it("importing the mail commands, or what imports them, loads no plug-in list", async () => {
    await import("../accounts/missed-mail.ts");
    await import("../notifications/storage-notice.ts");
    await import("../admin/send-by-hand.ts");
    await import("./emails/all-mails.ts");

    expect(loaded.plugins).toBe(false);
});
