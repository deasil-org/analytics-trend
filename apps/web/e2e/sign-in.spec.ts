import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { API_DIR, apiEnv } from "./env.ts";
import { authenticator } from "./totp.ts";

// Signing in with a second factor, in a real browser.
// The code field sends its form on the sixth digit, so Enter or the button
// pressed after it would send the code again; the API refuses a code it has
// seen, and the browser kept only that refusal, so a right code read as wrong
// and a recovery code was spent for nothing. The unit tests passed through all
// of it. Each way of finishing a sign-in here must send the code once and end
// signed in.

const PASSWORD = "a long and unremarkable password";

// One login per worker, made in beforeAll. After a failure Playwright carries
// on in a new worker, which makes a login of its own, so one broken way of
// signing in never hides whether the others work.
let email: string;
let nextCode: () => Promise<string>;
let recoveryCodes: string[] = [];

type Send = { path: string; status?: number };

/** Every POST the browser makes to this form's page, whichever way it is sent. */
function sendsTo(page: Page, pathname: string): Send[] {
    const sent: Send[] = [];
    page.on("request", (request) => {
        if (request.method() !== "POST") return;
        const path = new URL(request.url()).pathname;
        // With the page's script, React Router posts to `<page>.data`; without it,
        // the form posts to the page itself.
        if (path !== pathname && path !== `${pathname}.data`) return;
        const send: Send = { path };
        sent.push(send);
        request.response().then(
            (response) => (send.status = response?.status()),
            () => {},
        );
    });
    return sent;
}

const describe = (sent: Send[]) =>
    sent.map((send) => `${send.path} ${send.status ?? "(no answer)"}`).join(", ");

/** An invite code, made as the operator makes one (`pnpm --filter api invite`). */
function mintInviteCode(): string {
    const output = execFileSync(
        process.execPath,
        ["--conditions=@analytics-trend/source", "--import", "tsx", "src/accounts/invites.ts", "1"],
        {
            cwd: API_DIR,
            env: { ...process.env, ...apiEnv },
            encoding: "utf8",
        },
    );
    const code = /\b[A-Z2-9]{4}-[A-Z2-9]{4}\b/.exec(output)?.[0];
    if (!code) throw new Error(`no invite code in: ${output}`);
    return code;
}

/** The password step, leaving the page on the code form, ready to type into. */
async function enterPassword(page: Page): Promise<Send[]> {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL(/\/login\/code/);
    // Hydrated, so the field's own script is what sends the code.
    await page.waitForLoadState("networkidle");
    return sendsTo(page, "/login/code");
}

/** Signed in, after exactly one send. */
async function expectSignedInAfterOneSend(page: Page, sent: Send[]) {
    await page.waitForURL(/\/projects/, { timeout: 15_000 }).catch(() => {});
    // Long enough for a second send, had there been one, to come back.
    await page.waitForLoadState("networkidle");
    const alerts = (await page.getByRole("alert").allTextContents()).filter(
        (text) => text.trim() !== "",
    );
    const story = `sent: ${describe(sent) || "nothing"}; the page says: ${alerts.join(" ") || "nothing"}; at ${page.url()}`;
    expect(sent, story).toHaveLength(1);
    expect(alerts, story).toEqual([]);
    await expect(page, story).toHaveURL(/\/projects/);
}

// Sign-up with an invite code, then two-factor setup, as a new customer does.
test.beforeAll(async ({ browser }, testInfo) => {
    email = `browser-test-${testInfo.workerIndex}@analytics.test`;
    const page = await browser.newPage();

    await page.goto("/signup", { waitUntil: "networkidle" });
    await page.locator('input[name="inviteCode"]').fill(mintInviteCode());
    await page.locator('input[name="accountName"]').fill("Browser test");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();

    await page.waitForURL(/\/login\/setup/);
    await page.waitForLoadState("networkidle");
    const key = (await page.locator(".auth-key code").textContent())?.replace(/\s/g, "") ?? "";
    expect(key).toMatch(/^[A-Z2-7]{16,}$/);
    nextCode = authenticator(key);

    const sent = sendsTo(page, "/login/setup");
    await page.locator('input[name="code"]').pressSequentially(await nextCode(), { delay: 40 });
    await page.getByRole("button", { name: "Turn on two-factor sign-in" }).click();

    const list = page.getByRole("list", { name: "Recovery codes" });
    await expect(list).toBeVisible();
    recoveryCodes = await list.getByRole("listitem").allTextContents();
    expect(recoveryCodes.length).toBeGreaterThan(1);
    expect(sent, describe(sent)).toHaveLength(1);

    // By its words, as a person ticks it: the box itself is drawn over a hidden input.
    await page.getByText("I have saved them somewhere safe").click();
    await expect(page.getByRole("checkbox")).toBeChecked();
    await page.getByRole("button", { name: "Continue to the dashboard" }).click();
    await expect(page).toHaveURL(/\/projects/);
    await page.close();
});

test("signs in by typing the code, which sends itself", async ({ page }) => {
    const sent = await enterPassword(page);
    await page.locator('input[name="code"]').pressSequentially(await nextCode(), { delay: 40 });
    await expectSignedInAfterOneSend(page, sent);
});

test("signs in by typing the code and pressing Enter", async ({ page }) => {
    const sent = await enterPassword(page);
    await page.locator('input[name="code"]').pressSequentially(await nextCode(), { delay: 40 });
    await page.keyboard.press("Enter");
    await expectSignedInAfterOneSend(page, sent);
});

test("signs in with a recovery code", async ({ page }) => {
    await enterPassword(page);
    await page.getByRole("link", { name: "Use a recovery code instead" }).click();
    await page.waitForURL(/recovery=1/);
    await page.waitForLoadState("networkidle");
    const sent = sendsTo(page, "/login/code");
    await page
        .locator('input[name="recoveryCode"]')
        .pressSequentially(recoveryCodes[0]!, { delay: 40 });
    await page.keyboard.press("Enter");
    await expectSignedInAfterOneSend(page, sent);
});

test("signs in by typing the code and clicking Continue", async ({ page }) => {
    const sent = await enterPassword(page);
    await page.locator('input[name="code"]').pressSequentially(await nextCode(), { delay: 40 });
    // The code has sent itself, so the button is busy or already gone, as a
    // person's own press can find it: press without waiting for it to be ready.
    await page
        .getByRole("button", { name: "Continue", exact: true })
        .click({ force: true, timeout: 2_000 })
        .catch(() => {});
    await expectSignedInAfterOneSend(page, sent);
});
