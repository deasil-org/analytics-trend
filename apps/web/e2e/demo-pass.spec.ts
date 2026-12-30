import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { API_DIR, API_URL, apiEnv } from "./env.ts";

// The live demo's pass, in a real browser. A signed-out
// request is given a demo screen only when it carries a pass, which the
// browser keeps in localStorage and has to send itself: in the address of a
// page, taken out again before anyone sees it, and in a header for a screen's
// data. The unit tests hold each piece; this holds them together, where one
// loose end is a person looking at a button on every page, or going round in
// circles.
//
// The door that asks for the pass is the production server's (server.ts).
// The development server the other browser tests use does not run it, so this
// builds the app and starts that server itself, against the same API.

const PORT = Number(process.env.E2E_DEMO_PORT ?? 5177);
const SITE = `http://localhost:${PORT}`;
const WEB_DIR = path.resolve(import.meta.dirname, "..");
const STORAGE_KEY = "analyticstrend.demoPass";
const PASS_KEY = "ab".repeat(32);

let server: ChildProcess | undefined;
let demoId: string;

test.beforeAll(async () => {
    test.setTimeout(300_000);
    // The demo's projects with no history: its screens are drawn empty, which
    // is all these tests look at. Filling ninety days takes minutes.
    execFileSync(
        process.execPath,
        [
            "--conditions=@analytics-trend/source",
            "--import",
            "tsx",
            "--input-type=module",
            "-e",
            "const { ensureDemo } = await import('./src/demo/setup.ts'); await ensureDemo({ fill: false }); process.exit(0);",
        ],
        { cwd: API_DIR, env: { ...process.env, ...apiEnv }, stdio: "inherit" },
    );
    execFileSync(process.execPath, ["node_modules/@react-router/dev/bin.cjs", "build"], {
        cwd: WEB_DIR,
        stdio: "inherit",
    });
    server = spawn(process.execPath, ["server.ts"], {
        cwd: WEB_DIR,
        env: {
            ...process.env,
            NODE_ENV: "production",
            PORT: String(PORT),
            API_BASE_URL: API_URL,
            TRUST_PROXY_HOPS: "0",
            DEMO_PASS_KEY: PASS_KEY,
            DEMO_PASS: "",
        },
        stdio: "ignore",
    });
    await expect
        .poll(
            () =>
                fetch(`${SITE}/login`).then(
                    (answer) => answer.status,
                    () => 0,
                ),
            { timeout: 60_000 },
        )
        .toBe(200);

    const { projects } = (await (await fetch(`${API_URL}/api/demo/projects`)).json()) as {
        projects: { id: string; kind: string }[];
    };
    demoId = projects.find((project) => project.kind === "web")!.id;
});

test.afterAll(() => {
    server?.kill();
});

type Loaded = { status: number; address: string };

/** Every page the browser asks the site for, in order, with how it was answered. */
function pagesAskedFor(page: Page): Loaded[] {
    const loaded: Loaded[] = [];
    page.on("response", (response) => {
        if (response.request().resourceType() !== "document" || !response.url().startsWith(SITE))
            return;
        loaded.push({ status: response.status(), address: response.url().slice(SITE.length) });
    });
    return loaded;
}

const keptPass = (page: Page) => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
const demoScreen = (page: Page) => page.getByRole("region", { name: "Demo" });

test("a direct link meets the button once, and after the press every screen opens directly", async ({
    page,
}) => {
    const loaded = pagesAskedFor(page);
    const screen = `/projects/${demoId}/pages?range=7`;

    await page.goto(`${SITE}${screen}`);
    const button = page.getByRole("button", { name: "See the live demo" });
    await expect(button).toBeVisible();
    expect(loaded).toEqual([{ status: 403, address: screen }]);

    await button.click();
    await expect(demoScreen(page)).toBeVisible();
    const pass = await keptPass(page);
    expect(pass).toMatch(/^\d+\.[\w-]{43}$/);
    expect(loaded.at(-1)).toEqual({ status: 200, address: `${screen}&pass=${pass}` });
    // Out of the address before anyone reads it.
    expect(page.url()).toBe(`${SITE}${screen}`);

    // Another screen: a link with no pass on it, followed in one request.
    const link = page.locator(`a[href^="/projects/${demoId}/events"]`).first();
    expect(await link.getAttribute("href")).not.toContain("pass=");
    loaded.length = 0;
    await link.click();
    await page.waitForURL(/\/events/);
    await expect(demoScreen(page)).toBeVisible();
    expect(loaded.map((each) => each.status)).toEqual([200]);
    expect(loaded[0]!.address).toContain(`pass=${pass}`);
    expect(page.url()).not.toContain("pass=");

    // A reload asks for the address as the person sees it, without a pass: the
    // small page goes on by itself, and no button is pressed.
    loaded.length = 0;
    await page.reload();
    await expect(demoScreen(page)).toBeVisible();
    expect(loaded.map((each) => each.status)).toEqual([403, 200]);
    expect(page.url()).not.toContain("pass=");
});

test("a pass that has run out is replaced without a press", async ({ page }) => {
    const seconds = (Math.floor(Date.now() / 3_600_000) - 1) * 3_600;
    const signature = createHmac("sha256", Buffer.from(PASS_KEY, "hex"))
        .update(`demo-pass:${seconds}`)
        .digest("base64url");
    const runOut = `${seconds}.${signature}`;
    await page.goto(`${SITE}/pricing`);
    await page.evaluate(
        ([key, value]) => localStorage.setItem(key!, value!),
        [STORAGE_KEY, runOut],
    );

    const replaced: (string | undefined)[] = [];
    page.on("request", (request) => {
        if (request.method() === "POST" && new URL(request.url()).pathname === "/demo/pass")
            replaced.push(request.headers()["x-demo-pass"]);
    });
    await page.goto(`${SITE}/projects/${demoId}`);
    await expect(demoScreen(page)).toBeVisible();
    expect(replaced).toEqual([runOut]);
    expect(await keptPass(page)).not.toBe(runOut);
});

test("the site's own link to the demo is the press", async ({ page }) => {
    const loaded = pagesAskedFor(page);
    // The page for an address that is not there: the one screen of this app that
    // still has the site's menu, since the home page and pricing left it.
    await page.goto(`${SITE}/no-such-page`);
    loaded.length = 0;
    await page.getByRole("link", { name: "Live demo" }).first().click();
    await expect(demoScreen(page)).toBeVisible();
    // /demo, then the demo's first project: never the small page.
    expect(loaded.map((each) => each.status)).toEqual([302, 200]);
    expect(page.url()).toBe(`${SITE}/projects/${demoId}`);
    expect(await keptPass(page)).toMatch(/^\d+\.[\w-]{43}$/);
});

test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("the small page says the demo needs it", async ({ page }) => {
        const answer = await page.goto(`${SITE}/projects/${demoId}`);
        expect(answer?.status()).toBe(403);
        // Read from the page itself: Playwright's text locators never look inside
        // <noscript>, whether or not scripts run.
        await expect(page.locator(".noscript")).toBeVisible();
        expect(await page.locator("body").innerText()).toContain("The live demo needs JavaScript.");
        await expect(page.locator("#open")).toBeHidden();
    });
});
