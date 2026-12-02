import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Two rules about how this stack is wired, each learned from a production
// incident on the shared droplet. They are checked against the Compose files
// themselves because both failures were silent: nothing errored, the site
// just quietly served the wrong thing.

const ROOT = import.meta.dirname;
const FILES = ["docker-compose.yml", "docker-compose.override.yml"].filter((file) =>
    existsSync(join(ROOT, file)),
);

type Service = { name: string; onEdge: boolean; lines: string[] };

// A deliberately small reader for the shape these files actually have —
// two-space indentation, services at depth one — rather than a YAML
// dependency at the repository root for the sake of one test.
function services(text: string): Service[] {
    const found: Service[] = [];
    let inServices = false;
    let current: Service | undefined;

    for (const line of text.split(/\r?\n/)) {
        if (/^\S/.test(line)) {
            inServices = /^services:\s*$/.test(line);
            current = undefined;
            continue;
        }
        if (!inServices) continue;

        const key = /^ {2}([a-z][a-z0-9_-]*):\s*$/.exec(line);
        if (key) {
            current = { name: key[1]!, onEdge: false, lines: [] };
            found.push(current);
            continue;
        }
        if (!current) continue;

        current.lines.push(line);
        if (/^\s+edge:\s*$/.test(line) || /^\s+- edge\s*$/.test(line)) current.onEdge = true;
    }

    return found;
}

function urlHosts(lines: string[]): string[] {
    return lines
        .filter((line) => !line.trimStart().startsWith("#"))
        .flatMap((line) => [...line.matchAll(/[a-z]+:\/\/(?:[^@\s/]*@)?([a-z0-9_-]+):\d+/g)])
        .map((match) => match[1]!);
}

function publishedPorts(lines: string[]): string[] {
    const ports: string[] = [];
    let inPorts = false;

    for (const line of lines) {
        if (/^\s{4}ports:\s*$/.test(line)) {
            inPorts = true;
            continue;
        }
        if (inPorts && /^\s{4}\S/.test(line)) inPorts = false;
        const entry = inPorts ? /^\s+-\s+"?([^"\s#]+)"?/.exec(line) : null;
        if (entry) ports.push(entry[1]!);
    }

    return ports;
}

describe.each(FILES)("%s", (file) => {
    const text = readFileSync(join(ROOT, file), "utf8");
    const all = services(readFileSync(join(ROOT, "docker-compose.yml"), "utf8"));
    const inThisFile = services(text);

    it("never addresses a service on the shared edge network by its bare name", () => {
        // Compose registers every service's name as an alias on every network it
        // joins. On `edge`, which every project on the droplet shares, `api`
        // therefore means this project's api *and* every other project's api at
        // once, and DNS hands back either. That is how another site's web server
        // spent eleven days intermittently asking this API for its products, and
        // this dashboard's server-side rendering was exposed to the mirror image
        // of the same fault. Use the project-unique alias instead.
        const ambiguous = new Set(
            all.filter((service) => service.onEdge).map((service) => service.name),
        );

        for (const service of inThisFile) {
            for (const host of urlHosts(service.lines)) {
                expect(
                    ambiguous.has(host),
                    `${service.name} addresses "${host}" by its bare name`,
                ).toBe(false);
            }
        }
    });

    it("publishes the database on the loopback interface only", () => {
        // A bare "5434:5432" binds every interface, and Docker writes its own
        // iptables rules ahead of ufw — so on the droplet that one line put the
        // production database on the public internet, whatever the firewall
        // said. Loopback keeps local tools and an SSH tunnel working.
        //
        // Scoped to databases on purpose: a local dev proxy publishing 80 and 443
        // on every interface is doing its job, and the rule should not fight it.
        const databases = new Set(
            all
                .filter((service) =>
                    service.lines.some((line) => /^\s+image:\s*postgres/.test(line)),
                )
                .map((service) => service.name),
        );

        for (const service of inThisFile.filter((candidate) => databases.has(candidate.name))) {
            for (const port of publishedPorts(service.lines)) {
                expect(
                    port.startsWith("127.0.0.1:"),
                    `${service.name} publishes ${port} on every interface`,
                ).toBe(true);
            }
        }
    });
});

describe("the production web service", () => {
    it("trusts the one proxy in front of it, so the signup limit sees real addresses", () => {
        // Without it the web server reads no address at all, and the limit of two
        // signups a day per network quietly stops applying.
        const web = services(readFileSync(join(ROOT, "docker-compose.yml"), "utf8")).find(
            (service) => service.name === "web",
        );
        expect(web?.lines.some((line) => /^\s+TRUST_PROXY_HOPS:\s*"1"\s*$/.test(line))).toBe(true);
    });
});

describe("the production stack's logs", () => {
    it("are rotated for every service, so a flood of requests cannot fill the disk", () => {
        // Docker keeps a container's log without limit unless it is told
        // otherwise. The web server writes two lines for every request, the ones
        // its door turns away too (apps/web/app/lib/demo-door.server.ts), and the
        // crawl of 2026-11-13 sent 21 requests a second for hours: hundreds of
        // megabytes a day, on a small disk three sites share.
        const text = readFileSync(join(ROOT, "docker-compose.yml"), "utf8");
        const lines = text.split(/\r?\n/);
        const start = lines.indexOf("x-logging: &logging");
        expect(start, "docker-compose.yml has no x-logging: &logging").toBeGreaterThanOrEqual(0);
        expect(lines.slice(start + 1, start + 5)).toEqual([
            "  driver: json-file",
            "  options:",
            expect.stringMatching(/^ {4}max-size: "\d+m"$/),
            expect.stringMatching(/^ {4}max-file: "\d+"$/),
        ]);

        const all = services(text);
        expect(all.length).toBeGreaterThan(0);
        for (const service of all) {
            expect(
                service.lines.some((line) => /^ {4}logging: \*logging\s*$/.test(line)),
                `${service.name} keeps its log without limit`,
            ).toBe(true);
        }
    });
});

describe("the demo's own copy of the web server", () => {
    // The public demo, for anyone not signed in, is answered by a second copy
    // of the web server: the proxy's Caddyfile sends it there. A crawler working
    // through the demo took the whole site down on 2026-11-12 and again on
    // 2026-11-13. In a container with a ceiling, the worst one can do is make
    // the demo slow.
    const all = services(readFileSync(join(ROOT, "docker-compose.yml"), "utf8"));
    const web = all.find((service) => service.name === "web");
    const demo = all.find((service) => service.name === "demo");
    const has = (service: Service | undefined, line: RegExp) =>
        Boolean(service?.lines.some((candidate) => line.test(candidate)));

    it("runs the web server's own image, so its pages name scripts the web server has", () => {
        // Only the demo's screens are routed to the copy. The scripts and styles
        // a screen names are asked of the web server, and two builds could name
        // them differently.
        expect(has(web, /^ {4}image: analytics-trend-web$/)).toBe(true);
        expect(has(demo, /^ {4}image: analytics-trend-web$/)).toBe(true);
        // Built once, as web's: a build of its own would be a second image.
        expect(has(demo, /^ {4}build:/)).toBe(false);
        expect(has(demo, /^ {4}pull_policy: never$/)).toBe(true);
    });

    it("has a ceiling on its CPU and its memory, and the web server has none", () => {
        expect(has(demo, /^ {4}cpus: "0\.\d+"$/)).toBe(true);
        expect(has(demo, /^ {4}mem_limit: \d+m$/)).toBe(true);
        expect(has(web, /^ {4}(cpus|mem_limit):/)).toBe(false);
    });

    it("is reached at at-demo, and is configured as the web server is", () => {
        expect(has(demo, /^ {10}- at-demo$/)).toBe(true);
        const settings = [
            /^ {6}NODE_ENV: production$/,
            /^ {6}PORT: 3000$/,
            /^ {6}API_BASE_URL: http:\/\/at-api:8000$/,
            /^ {6}TRUST_PROXY_HOPS: "1"$/,
            // The demo's pass: its key, so a pass from one copy is
            // good at the other and a deploy is not noticed, and its switch.
            /^ {6}DEMO_PASS_KEY: \$\{DEMO_PASS_KEY:-\}$/,
            /^ {6}DEMO_PASS: \$\{DEMO_PASS:-\}$/,
        ];
        for (const line of settings) {
            expect(has(web, line), `web: ${line}`).toBe(true);
            expect(has(demo, line), `demo: ${line}`).toBe(true);
        }
    });
});

describe("the component library", () => {
    // deasil-components is a public repository, installed at the commit
    // pnpm-lock.yaml pins, by its https address. Anyone can read it, so no build
    // is handed a key, and no image needs an SSH client to fetch it.
    const compose = readFileSync(join(ROOT, "docker-compose.yml"), "utf8");
    const built = ["api", "web", "docs"];
    const dockerfile = (app: string) => readFileSync(join(ROOT, "apps", app, "Dockerfile"), "utf8");

    it.each(built)("the %s image installs once, with nothing mounted", (app) => {
        const text = dockerfile(app);
        const lines = text.split(/\r?\n/).map((line) => line.trim());
        expect(lines).toContain("RUN pnpm install --frozen-lockfile");
        expect(text.match(/pnpm install/g)).toHaveLength(1);
        expect(text).not.toMatch(
            /--mount=type=secret|GIT_SSH_COMMAND|deasil[-_]components[-_.]key/,
        );
    });

    it.each(built)("the %s image has git where it installs, and not where it runs", (app) => {
        // pnpm fetches a git dependency with git itself.
        const text = dockerfile(app);
        const stage = (name: string) =>
            text.slice(
                text.indexOf(` AS ${name}`),
                text.indexOf("\nFROM ", text.indexOf(` AS ${name}`)) >>> 0,
            );
        expect(stage("deps")).toMatch(/(apk add --no-cache|apt-get install -y) git\b/);
        expect(stage("base")).not.toMatch(/\bgit\b/);
        expect(stage("runner")).not.toMatch(/\bgit\b/);
    });

    it.each(built)("the %s image fetches GitHub by the address the lockfile records", (app) => {
        const text = dockerfile(app);
        expect(text).not.toMatch(/insteadOf|openssh|ssh_known_hosts/);
    });

    it("hands no build a secret", () => {
        expect(compose).not.toMatch(/^secrets:/m);
        expect(compose).not.toMatch(/deasil_components_key/);
        expect(existsSync(join(ROOT, "scripts", "github-known-hosts"))).toBe(false);
    });

    it("keeps an old deploy key, if a host still has one, out of an image and out of a commit", () => {
        expect(readFileSync(join(ROOT, ".dockerignore"), "utf8")).toMatch(
            /^deasil-components\.key$/m,
        );
        expect(readFileSync(join(ROOT, ".gitignore"), "utf8")).toMatch(/^deasil-components\.key$/m);
    });
});

describe("the self-hosted stack", () => {
    const text = readFileSync(join(ROOT, "docker-compose.selfhost.yml"), "utf8");
    const found = services(text);

    it("runs the database, the API, the dashboard and Caddy, and no demo or docs", () => {
        expect(found.map((service) => service.name).sort()).toEqual([
            "api",
            "caddy",
            "postgres",
            "web",
        ]);
    });

    it("stands alone, with no network of ours and no address of ours", () => {
        expect(text).not.toMatch(/external:\s*true/);
        expect(text).not.toContain("edge");
        expect(text).not.toContain("analyticstrend.com");
    });

    it("is always self-hosted", () => {
        const api = found.find((service) => service.name === "api")!;
        expect(api.lines.some((line) => /^\s+EDITION: self-hosted\s*$/.test(line))).toBe(true);
    });

    it("serves the host's domain over HTTPS through Caddy", () => {
        const caddy = found.find((service) => service.name === "caddy")!.lines.join("\n");
        expect(caddy).toContain('"80:80"');
        expect(caddy).toContain('"443:443"');
        expect(caddy).toContain("./deploy/selfhost/Caddyfile:/etc/caddy/Caddyfile:ro");
        expect(readFileSync(join(ROOT, "deploy/selfhost/Caddyfile"), "utf8")).toContain(
            "{$DOMAIN}",
        );
    });

    it("rotates every service's log", () => {
        for (const service of found)
            expect(
                service.lines.some((line) => /logging: \*logging/.test(line)),
                service.name,
            ).toBe(true);
    });
});

describe(".env.example", () => {
    const text = readFileSync(join(ROOT, ".env.example"), "utf8");

    it.each([
        "EDITION",
        "DEMO",
        "DOMAIN",
        "APP_URL",
        "MAIL_FROM",
        "SMTP_URL",
        "ORGANISATION_NAME",
        "ACCEPT_TERMS",
        "TERMS_URL",
        "PRIVACY_URL",
        "BRAND_LOGO",
        "BRAND_LOGO_DARK",
        "BRAND_COLOUR",
    ])("lists %s, with a comment above it", (name) => {
        const lines = text.split("\n");
        const at = lines.findIndex((line) => line.startsWith(`${name}=`));
        expect(at, name).toBeGreaterThan(0);
        expect(lines[at - 1]!.startsWith("#"), name).toBe(true);
    });

    // The droplet's .env was copied from this file: an example address here
    // would run analyticstrend.com as example.org, and the start checks skip
    // the hosted edition.
    it("leaves every address empty, for the host to fill in", () => {
        for (const name of ["DOMAIN", "APP_URL", "MAIL_FROM"]) {
            const line = text.split("\n").find((each) => each.startsWith(`${name}=`));
            expect(line, name).toBe(`${name}=`);
        }
    });

    // A key written here is public, and a copy that kept it would seal its
    // sessions with a key anyone can read. So both are blank and Required.
    it("ships no key, and marks both keys Required", () => {
        const lines = text.split("\n");
        for (const name of ["SESSION_SECRET", "TWO_FACTOR_KEY"]) {
            const at = lines.findIndex((each) => each.startsWith(`${name}=`));
            expect(lines[at], name).toBe(`${name}=`);
            const comment = lines.slice(0, at).reverse();
            const block = comment.slice(
                0,
                comment.findIndex((each) => !each.startsWith("#")),
            );
            expect(block.join(" "), name).toMatch(/Required/);
        }
    });

    it("says which settings a self-hosted copy must set", () => {
        for (const name of [
            "APP_URL",
            "MAIL_FROM",
            "ORGANISATION_NAME",
            "ACCEPT_TERMS",
            "DOMAIN",
        ]) {
            const lines = text.split("\n");
            const at = lines.findIndex((line) => line.startsWith(`${name}=`));
            expect(lines.slice(Math.max(0, at - 4), at).join("\n"), name).toMatch(/Required/);
        }
    });
});

describe("docker-compose.selfhost.yml's own checks", () => {
    const text = readFileSync(join(ROOT, "docker-compose.selfhost.yml"), "utf8");

    // An empty DOMAIN turns Caddy's site block into its global options, and
    // Caddy then fails with an error that names neither. Compose says it first.
    it("refuses to start without DOMAIN, and says so", () => {
        expect(text).toMatch(/DOMAIN: \$\{DOMAIN:\?[^}]+\}/);
    });
});
