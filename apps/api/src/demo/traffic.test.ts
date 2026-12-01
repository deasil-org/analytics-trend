import { describe, expect, it } from "vitest";
import { REGIONS } from "../collect/regions.ts";
import { hourOfTraffic, rng, seedFor } from "./traffic.ts";

// The demo's made-up traffic: random, but the same for a
// given project and hour, believable in its shape, and holding nothing real.

const WEB = { id: "demo-web", kind: "web" as const };
const EXTENSION = { id: "demo-ext", kind: "extension" as const };
const APP = { id: "demo-app", kind: "app" as const };
const HOUR = 3_600_000;

function day(project: typeof WEB | typeof EXTENSION | typeof APP, iso: string) {
    const start = new Date(`${iso}T00:00:00Z`).getTime();
    return Array.from({ length: 24 }, (_, hour) =>
        hourOfTraffic(project, new Date(start + hour * HOUR)),
    ).flat();
}

describe("rng and seedFor", () => {
    it("repeat exactly for the same seed, and differ between hours", () => {
        const a = rng(seedFor("p", new Date("2026-10-07T10:00:00Z")));
        const b = rng(seedFor("p", new Date("2026-10-07T10:00:00Z")));
        expect([a(), a(), a()]).toEqual([b(), b(), b()]);
        expect(seedFor("p", new Date("2026-10-07T10:00:00Z"))).not.toBe(
            seedFor("p", new Date("2026-10-07T11:00:00Z")),
        );
    });
});

describe("hourOfTraffic", () => {
    it("gives the same visits for the same project and hour", () => {
        const hour = new Date("2026-10-07T15:00:00Z");
        expect(hourOfTraffic(WEB, hour)).toEqual(hourOfTraffic(WEB, hour));
    });

    it("keeps each day's visitors near the target, busier on weekdays", () => {
        const weekday = new Set(day(WEB, "2026-10-07").map((visit) => visit.anonymousId)).size;
        const saturday = new Set(day(WEB, "2026-10-10").map((visit) => visit.anonymousId)).size;
        expect(weekday).toBeGreaterThan(140);
        expect(weekday).toBeLessThan(320);
        expect(saturday).toBeLessThan(weekday);
        const users = new Set(day(EXTENSION, "2026-10-07").map((visit) => visit.anonymousId)).size;
        expect(users).toBeGreaterThan(60);
        expect(users).toBeLessThan(170);
    });

    it("sends website visits with paths, sources and named events", () => {
        const visits = day(WEB, "2026-10-07");
        const events = visits.flatMap((visit) => visit.events);
        expect(visits.every((visit) => visit.client === "web")).toBe(true);
        expect(
            events
                .filter((event) => event.name === "page_view")
                .every((event) => typeof event.props?.$path === "string"),
        ).toBe(true);
        expect(events.some((event) => event.name === "recipe_saved")).toBe(true);
        expect(events.some((event) => typeof event.props?.$referrer === "string")).toBe(true);
        expect(events.some((event) => typeof event.props?.$utm_source === "string")).toBe(true);
    });

    it("sends visits from AI assistants and from sites the hostname list does not know", () => {
        const events = Array.from({ length: 7 }, (_, offset) => day(WEB, `2026-10-0${offset + 1}`))
            .flat()
            .flatMap((visit) => visit.events);
        expect(events.some((event) => event.props?.$referrer === "chatgpt.com")).toBe(true);
        expect(events.some((event) => event.props?.$utm_source === "chatgpt.com")).toBe(true);
        expect(events.some((event) => event.props?.$referrer === "weeknightcooks.example")).toBe(
            true,
        );
    });

    it("chains each page view after the first to the page before it", () => {
        for (const visit of day(WEB, "2026-10-07")) {
            const views = visit.events.filter((event) => event.name === "page_view");
            expect(views[0]!.props?.$from_path).toBeUndefined();
            for (let index = 1; index < views.length; index += 1) {
                expect(views[index]!.props?.$from_path).toBe(views[index - 1]!.props?.$path);
            }
        }
    });

    it("sends extension use, and an uninstall now and then", () => {
        const visits = Array.from({ length: 7 }, (_, offset) =>
            day(EXTENSION, `2026-10-0${offset + 1}`),
        ).flat();
        expect(visits.every((visit) => visit.client === "extension")).toBe(true);
        expect(
            visits.flatMap((visit) => visit.events).some((event) => event.name === "tabs_grouped"),
        ).toBe(true);
        expect(visits.some((visit) => visit.uninstall)).toBe(true);
    });

    it("sends app use with client app, each session opening the app first", () => {
        const visits = Array.from({ length: 7 }, (_, offset) =>
            day(APP, `2026-10-0${offset + 1}`),
        ).flat();
        const users = new Set(day(APP, "2026-10-07").map((visit) => visit.anonymousId)).size;
        expect(users).toBeGreaterThan(70);
        expect(users).toBeLessThan(200);
        expect(visits.every((visit) => visit.client === "app")).toBe(true);
        const sessions = visits.filter((visit) => !visit.uninstall);
        expect(sessions.every((visit) => visit.events[0]!.name === "app_opened")).toBe(true);
        const names = new Set(sessions.flatMap((visit) => visit.events.map((event) => event.name)));
        expect([...names].sort()).toEqual([
            "app_opened",
            "note_created",
            "note_shared",
            "screen_view",
            "sync_failed",
            "sync_finished",
        ]);
    });

    // A native app's User-Agent names no browser: the system and device type are
    // what the app declares.
    it("records an app user's system and device type, and no browser", () => {
        const devices = new Set(
            day(APP, "2026-10-07").map((visit) => JSON.stringify(visit.device)),
        );
        expect(
            [...devices]
                .map((device) => JSON.parse(device))
                .every((device) => device.browser === null),
        ).toBe(true);
        const systems = new Set(
            [...devices].map((device) => `${JSON.parse(device).os} ${JSON.parse(device).device}`),
        );
        for (const expected of ["iOS mobile", "Android mobile", "macOS desktop", "Windows desktop"])
            expect(systems).toContain(expected);
    });

    // A desktop uninstaller can send an uninstall event; a mobile app cannot.
    it("takes an app's uninstalls from desktop users only", () => {
        const visits = Array.from({ length: 30 }, (_, offset) =>
            day(APP, new Date(Date.UTC(2026, 8, 1 + offset)).toISOString().slice(0, 10)),
        ).flat();
        const uninstalls = visits.filter((visit) => visit.uninstall);
        expect(uninstalls.length).toBeGreaterThan(5);
        for (const uninstall of uninstalls) {
            expect(uninstall.client).toBe("app");
            expect(uninstall.device.device).toBe("desktop");
            expect(uninstall.events.map((event) => event.name)).toEqual(["uninstall"]);
        }
    });

    it("places every event inside its hour, with a region only from the known list", () => {
        const hour = new Date("2026-10-07T15:00:00Z");
        for (const visit of hourOfTraffic(WEB, hour)) {
            for (const event of visit.events) {
                const ts = new Date(event.ts).getTime();
                expect(ts).toBeGreaterThanOrEqual(hour.getTime());
                expect(ts).toBeLessThan(hour.getTime() + HOUR);
            }
            if (visit.location.region)
                expect(REGIONS[visit.location.country!]!.regions).toContain(visit.location.region);
        }
    });

    // An anonymous id lives in one browser's storage, so it never changes
    // browser, system or device. Visitors who moved between them would be
    // counted once under each, and the Devices and Locations shares would add
    // up to more than 100%.
    it("keeps each visitor on one browser, system, device and location", () => {
        for (const project of [WEB, EXTENSION, APP]) {
            const traits = new Map<string, Set<string>>();
            const visitsBy = new Map<string, number>();
            for (let offset = 0; offset < 14; offset += 1) {
                const date = new Date(Date.UTC(2026, 8, 20 + offset)).toISOString().slice(0, 10);
                for (const visit of day(project, date)) {
                    const seen = traits.get(visit.anonymousId) ?? new Set<string>();
                    seen.add(JSON.stringify([visit.device, visit.location]));
                    traits.set(visit.anonymousId, seen);
                    visitsBy.set(visit.anonymousId, (visitsBy.get(visit.anonymousId) ?? 0) + 1);
                }
            }
            // Enough returning visitors that a change between visits would show.
            expect([...visitsBy.values()].filter((count) => count > 1).length).toBeGreaterThan(100);
            expect([...traits.entries()].filter(([, seen]) => seen.size > 1)).toEqual([]);
        }
    });

    it("gives each visitor one language, read in their country", () => {
        const READ_IN: Record<string, string[]> = {
            US: ["en", "es"],
            CA: ["en", "fr"],
            GB: ["en"],
            DE: ["de", "en"],
            FR: ["fr"],
            IN: ["en", "hi"],
            BR: ["pt", "en"],
            JP: ["ja"],
            NL: ["nl", "en"],
            AU: ["en"],
        };
        const languages = new Map<string, Set<string>>();
        const all = new Set<string>();
        for (let offset = 0; offset < 14; offset += 1) {
            const date = new Date(Date.UTC(2026, 8, 20 + offset)).toISOString().slice(0, 10);
            for (const visit of day(WEB, date)) {
                expect(READ_IN[visit.location.country ?? ""]).toContain(visit.language);
                const seen = languages.get(visit.anonymousId) ?? new Set<string>();
                seen.add(visit.language);
                languages.set(visit.anonymousId, seen);
                all.add(visit.language);
            }
        }
        expect([...languages.values()].filter((seen) => seen.size > 1)).toEqual([]);
        // More than one language in a country, so the Languages tab has something to show.
        expect(all.has("fr") && all.has("en")).toBe(true);
    });

    it("gives an uninstall the device and location its visitor always had", () => {
        const visits = Array.from({ length: 30 }, (_, offset) =>
            day(EXTENSION, new Date(Date.UTC(2026, 8, 1 + offset)).toISOString().slice(0, 10)),
        ).flat();
        const uninstalls = visits.filter((visit) => visit.uninstall);
        expect(uninstalls.length).toBeGreaterThan(5);
        for (const uninstall of uninstalls) {
            for (const other of visits.filter(
                (visit) => visit.anonymousId === uninstall.anonymousId,
            )) {
                expect(other.device).toEqual(uninstall.device);
                expect(other.location).toEqual(uninstall.location);
            }
        }
    });

    it("holds no IP address and no User-Agent anywhere", () => {
        const text = JSON.stringify(
            day(WEB, "2026-10-07").concat(day(EXTENSION, "2026-10-07"), day(APP, "2026-10-07")),
        );
        expect(text).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
        expect(text).not.toMatch(/Mozilla\/|AppleWebKit|userAgent|user-agent/i);
    });
});

// The App and the extension send versions with believable
// rollouts, releases on a fixed cadence so the demo keeps moving; the website
// sends none.
describe("the demo's versions", () => {
    // Field Notes: 2.<minor>.<patch>, and 2.<next>.0-beta.1 for a few.
    const order = (version: string) => {
        const match = /^(\d+)\.(\d+)\.(\d+)(-beta\.1)?$/.exec(version)!;
        const minor = Number(match[2]);
        return match[4] ? minor - 0.5 : minor + Number(match[3]) / 10;
    };
    const days = (project: typeof WEB | typeof EXTENSION | typeof APP, from: Date, count: number) =>
        Array.from({ length: count }, (_, offset) =>
            day(project, new Date(from.getTime() + offset * 86_400_000).toISOString().slice(0, 10)),
        );
    const NINETY = days(APP, new Date(Date.UTC(2026, 6, 1)), 90);

    it("gives every app visit a version, a few on a beta", () => {
        const visits = NINETY.flat();
        expect(
            visits.every((visit) => /^2\.\d+\.\d(-beta\.1)?$/.test(visit.appVersion ?? "")),
        ).toBe(true);
        const releases = new Set(
            visits.map((visit) => visit.appVersion).filter((version) => !version!.includes("beta")),
        );
        expect(releases.size).toBeGreaterThanOrEqual(4);
        const users = new Set(visits.map((visit) => visit.anonymousId));
        const beta = new Set(
            visits
                .filter((visit) => visit.appVersion!.includes("beta"))
                .map((visit) => visit.anonymousId),
        );
        expect(beta.size / users.size).toBeGreaterThan(0.002);
        expect(beta.size / users.size).toBeLessThan(0.05);
    });

    it("lets a new release take hold over its first two weeks", () => {
        // The share of each day's users on the day's newest release.
        const shares = NINETY.map((visits) => {
            const versions = visits
                .map((visit) => visit.appVersion!)
                .filter((version) => !version.includes("beta"));
            const newest = Math.max(...versions.map((version) => Math.floor(order(version))));
            return (
                versions.filter((version) => Math.floor(order(version)) === newest).length /
                versions.length
            );
        });
        // Somewhere in 90 days a release is a few days old with under a third of
        // users, and somewhere one has more than half.
        expect(shares.some((share) => share < 0.35)).toBe(true);
        expect(shares.some((share) => share > 0.6)).toBe(true);
    });

    it("never moves a user back to an older version", () => {
        const seen = new Map<string, number>();
        for (const visit of NINETY.flat()) {
            const now = order(visit.appVersion!);
            const before = seen.get(visit.anonymousId);
            if (before !== undefined) expect(now, visit.anonymousId).toBeGreaterThanOrEqual(before);
            seen.set(visit.anonymousId, now);
        }
    });

    it("gives every extension visit a version of its own, and the website none", () => {
        // Its uninstalls come from the uninstall link, which sends no version.
        const extension = days(EXTENSION, new Date(Date.UTC(2026, 6, 1)), 90)
            .flat()
            .filter((visit) => !visit.uninstall);
        expect(extension.every((visit) => /^1\.\d+\.\d$/.test(visit.appVersion ?? ""))).toBe(true);
        expect(new Set(extension.map((visit) => visit.appVersion)).size).toBeGreaterThanOrEqual(2);
        expect(day(WEB, "2026-10-07").every((visit) => visit.appVersion === undefined)).toBe(true);
    });
});

// Field Notes shows screens as an app does: opened on Notes,
// or on Onboarding the first time, then into the editor, and now and then to
// Share, Sync status or Settings.
describe("the demo's screens", () => {
    const sessions = () =>
        Array.from({ length: 7 }, (_, offset) => day(APP, `2026-10-0${offset + 1}`))
            .flat()
            .filter((visit) => !visit.uninstall);
    const screensOf = (visit: { events: { name: string; props?: Record<string, unknown> }[] }) =>
        visit.events
            .filter((event) => event.name === "screen_view")
            .map((event) => event.props?.$screen as string);

    it("opens every session on a screen, Onboarding for some and Notes for most", () => {
        const visits = sessions();
        expect(visits.every((visit) => visit.events[1]?.name === "screen_view")).toBe(true);
        const first = visits.map((visit) => screensOf(visit)[0]);
        expect(first.filter((name) => name === "Notes").length).toBeGreaterThan(visits.length / 2);
        expect(first).toContain("Onboarding");
        expect(new Set(first)).toEqual(new Set(["Notes", "Onboarding"]));
    });

    it("goes from Notes to the editor before a note is made, and to Share before it is shared", () => {
        for (const visit of sessions()) {
            visit.events.forEach((event, index) => {
                if (event.name === "note_created")
                    expect(visit.events[index - 1]?.props?.$screen).toBe("Note editor");
                if (event.name === "note_shared")
                    expect(visit.events[index - 1]?.props?.$screen).toBe("Share");
            });
        }
    });

    it("visits Settings and Sync status now and then", () => {
        const all = sessions().flatMap(screensOf);
        expect(all).toContain("Settings");
        expect(all).toContain("Sync status");
        expect(all.filter((name) => name === "Settings").length).toBeLessThan(all.length / 5);
    });

    it("sends no screens from the website or the extension", () => {
        const others = day(WEB, "2026-10-07").concat(day(EXTENSION, "2026-10-07"));
        expect(
            others.some((visit) => visit.events.some((event) => event.name === "screen_view")),
        ).toBe(false);
    });
});

describe("hourOfTraffic and visible time", () => {
    it("sends a page_engagement after each page of a website visit, and some visits bounce", () => {
        const visits = Array.from({ length: 200 }, (_, index) =>
            hourOfTraffic(WEB, new Date(Date.UTC(2026, 8, 1 + Math.floor(index / 24), index % 24))),
        ).flat();
        const signals = visits
            .flatMap((visit) => visit.events)
            .filter((event) => event.name === "page_engagement");
        expect(signals.length).toBeGreaterThan(0);
        for (const event of signals) {
            const ms = event.props?.$engaged_ms as number;
            expect(Number.isInteger(ms) && ms >= 1_000 && ms <= 1_800_000).toBe(true);
        }
        const bounced = visits.filter(
            (visit) =>
                visit.events.filter((event) => event.name === "page_view").length === 1 &&
                visit.events.every(
                    (event) => event.name === "page_view" || event.name === "page_engagement",
                ) &&
                visit.events.some(
                    (event) =>
                        event.name === "page_engagement" &&
                        (event.props?.$engaged_ms as number) < 10_000,
                ),
        );
        expect(bounced.length).toBeGreaterThan(0);
    });
});
