import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Two rules about how the images are built, checked against the Dockerfiles
// themselves. Both failures happen only inside `docker build` or the running
// image, which no test and no pre-push step runs, so without this the first to
// notice would be a deploy.

const ROOT = import.meta.dirname;
const APPS = ["api", "web", "docs"];

function workspaces(folder: string): string[] {
    return readdirSync(join(ROOT, folder), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => `${folder}/${entry.name}`)
        .filter((dir) => existsSync(join(ROOT, dir, "package.json")));
}

// The lines of one stage: from its FROM line up to the next. Comments are
// dropped so a commented-out COPY does not count.
function stage(dockerfile: string, name: string): string[] {
    const lines = readFileSync(join(ROOT, dockerfile), "utf8").split(/\r?\n/);
    const start = lines.findIndex((line) =>
        new RegExp(`^FROM\\s+\\S+\\s+AS\\s+${name}\\s*$`, "i").test(line),
    );
    expect(start, `${dockerfile} has no ${name} stage`).toBeGreaterThanOrEqual(0);
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((line) => /^FROM\s/i.test(line));
    return (end === -1 ? rest : rest.slice(0, end))
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#"));
}

describe.each(APPS)("apps/%s/Dockerfile", (app) => {
    it("copies every workspace manifest before the install", () => {
        // pnpm refuses a frozen lockfile that names a workspace it cannot see,
        // so a package added to packages/* breaks every image until each
        // Dockerfile copies its package.json too.
        const deps = stage(`apps/${app}/Dockerfile`, "deps");

        for (const dir of [...workspaces("apps"), ...workspaces("packages")]) {
            expect(deps, `${dir}/package.json is not copied`).toContain(
                `COPY ${dir}/package.json ${dir}/package.json`,
            );
        }
    });
});

describe("the API's runtime image", () => {
    it("carries each workspace package the API depends on, built", () => {
        // node_modules holds only a link to a workspace package's folder, and in
        // the image its package.json points the runtime at dist/. Leave out any of
        // the three and the API fails at its first import.
        const manifest = JSON.parse(readFileSync(join(ROOT, "apps/api/package.json"), "utf8")) as {
            dependencies?: Record<string, string>;
        };
        const named = Object.entries(manifest.dependencies ?? {})
            .filter(([, version]) => version.startsWith("workspace:"))
            .map(([name]) => name);
        const byName = new Map(
            workspaces("packages").map((dir) => [
                (
                    JSON.parse(readFileSync(join(ROOT, dir, "package.json"), "utf8")) as {
                        name: string;
                    }
                ).name,
                dir,
            ]),
        );
        const runner = stage("apps/api/Dockerfile", "runner");

        expect(named.length).toBeGreaterThan(0);
        for (const name of named) {
            const dir = byName.get(name);
            expect(dir, `${name} is not under packages/`).toBeDefined();
            for (const part of ["package.json", "node_modules", "dist"]) {
                expect(runner, `${dir}/${part} is not copied into the image`).toContain(
                    `COPY --from=build /app/${dir}/${part} ./${dir}/${part}`,
                );
            }
        }
    });
});
