import { describe, expect, it } from "vitest";
import { createDemoGate, DemoBusy } from "./gate.ts";

// A run that finishes only when the test says so.
function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((yes, no) => {
        resolve = yes;
        reject = no;
    });
    return { promise, resolve, reject };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("the demo gate", () => {
    it("runs no more than its limit at once, and starts the next when one finishes", async () => {
        const gate = createDemoGate({ running: 2, waiting: 5 });
        const works = [deferred<string>(), deferred<string>(), deferred<string>()];
        const started: number[] = [];
        const runs = works.map((work, index) =>
            gate.run(`key-${index}`, () => {
                started.push(index);
                return work.promise;
            }),
        );

        await settle();
        expect(started).toEqual([0, 1]);

        works[0]!.resolve("first");
        await settle();
        expect(started).toEqual([0, 1, 2]);

        works[1]!.resolve("second");
        works[2]!.resolve("third");
        expect(await Promise.all(runs)).toEqual(["first", "second", "third"]);
    });

    it("shares one run between identical requests", async () => {
        const gate = createDemoGate({ running: 1, waiting: 0 });
        const work = deferred<string>();
        let calls = 0;
        const build = () => {
            calls += 1;
            return work.promise;
        };

        const first = gate.run("same", build);
        const second = gate.run("same", build);
        work.resolve("answer");

        expect(await Promise.all([first, second])).toEqual(["answer", "answer"]);
        expect(calls).toBe(1);
    });

    it("turns a request away at once when the queue is full, instead of piling up", async () => {
        const gate = createDemoGate({ running: 1, waiting: 1 });
        const work = deferred<string>();
        const running = gate.run("a", () => work.promise);
        const queued = gate.run("b", async () => "b");

        await expect(gate.run("c", async () => "c")).rejects.toBeInstanceOf(DemoBusy);

        work.resolve("a");
        expect(await Promise.all([running, queued])).toEqual(["a", "b"]);
    });

    it("frees the place of a run that fails, and runs the same request again next time", async () => {
        const gate = createDemoGate({ running: 1, waiting: 0 });
        const failure = new Error("database went away");

        await expect(gate.run("key", () => Promise.reject(failure))).rejects.toBe(failure);
        expect(await gate.run("key", async () => "recovered")).toBe("recovered");
    });

    // On 2026-11-12 a crawler kept both places full for hours, and the two
    // queries held the database's two cores between them.
    it("runs one at a time by default", async () => {
        const gate = createDemoGate();
        const works = [deferred<string>(), deferred<string>()];
        const started: number[] = [];
        const runs = works.map((work, index) =>
            gate.run(`key-${index}`, () => {
                started.push(index);
                return work.promise;
            }),
        );

        await settle();
        expect(started).toEqual([0]);

        works[0]!.resolve("first");
        works[1]!.resolve("second");
        expect(await Promise.all(runs)).toEqual(["first", "second"]);
    });

    // One at a time still lets a crawler keep that one place full all day: the
    // minute's budget is what bounds the database's work, however many
    // addresses ask, and whether they come through the web app or not.
    it("turns new work away once the minute's starts are used, and takes it again the next minute", async () => {
        let clock = 1_000_000;
        const gate = createDemoGate({
            running: 5,
            waiting: 5,
            startsPerMinute: 2,
            now: () => clock,
        });

        expect(await gate.run("a", async () => "a")).toBe("a");
        expect(await gate.run("b", async () => "b")).toBe("b");
        await expect(gate.run("c", async () => "c")).rejects.toBeInstanceOf(DemoBusy);

        clock += 60_000;
        expect(await gate.run("c", async () => "c")).toBe("c");
    });

    it("a request that shares a run in flight takes no start", async () => {
        const gate = createDemoGate({
            running: 5,
            waiting: 5,
            startsPerMinute: 1,
            now: () => 1_000_000,
        });
        const work = deferred<string>();

        const first = gate.run("same", () => work.promise);
        const second = gate.run("same", async () => "never run");
        work.resolve("shared");

        expect(await Promise.all([first, second])).toEqual(["shared", "shared"]);
        await expect(gate.run("other", async () => "other")).rejects.toBeInstanceOf(DemoBusy);
    });

    // On 2026-11-13 thirty starts a minute still kept the one place full: the
    // query a crawler asks for most takes 8 seconds. What bounds the database's
    // work is how long the demo's queries run, not how many start.
    it("turns new work away once the demo has run for its time, and takes it again as that time passes", async () => {
        let clock = 0;
        const gate = createDemoGate({
            running: 1,
            waiting: 5,
            startsPerMinute: 100,
            busyMs: 1_000,
            busyWindowMs: 5_000,
            now: () => clock,
        });
        // A run that takes `ms` on the test's clock.
        const lasting = (ms: number) => async () => {
            clock += ms;
            return "done";
        };

        expect(await gate.run("a", lasting(600))).toBe("done");
        expect(await gate.run("b", lasting(600))).toBe("done");
        await expect(gate.run("c", lasting(600))).rejects.toBeInstanceOf(DemoBusy);

        // The first run ended at 600, so it has left the window; the second has not.
        clock = 5_700;
        expect(await gate.run("c", lasting(600))).toBe("done");
    });

    it("turns away work that was waiting when the time ran out", async () => {
        let clock = 0;
        const gate = createDemoGate({
            running: 1,
            waiting: 5,
            startsPerMinute: 100,
            busyMs: 1_000,
            busyWindowMs: 5_000,
            now: () => clock,
        });
        const held = deferred<string>();
        let waitingRan = false;

        const first = gate.run("a", () => held.promise);
        const waiting = gate.run("b", async () => {
            waitingRan = true;
            return "b";
        });
        const refused = expect(waiting).rejects.toBeInstanceOf(DemoBusy);

        // The first run begins at 0, and is still going at 1,500.
        await settle();
        clock = 1_500;
        held.resolve("a");

        expect(await first).toBe("a");
        await refused;
        expect(waitingRan).toBe(false);
    });

    // The list of the demo's projects is a few rows, and every screen asks for
    // it before anything else. While a crawl has used the demo's time, a list
    // that could not be read again would close every screen, the cached ones
    // too. So it is let in whatever has been used, and uses nothing.
    it("takes work that is not counted whatever has been used, and counts nothing for it", async () => {
        let clock = 0;
        const gate = createDemoGate({
            running: 1,
            waiting: 5,
            startsPerMinute: 4,
            busyMs: 1_000,
            busyWindowMs: 600_000,
            now: () => clock,
        });
        const lasting = (ms: number) => async () => {
            clock += ms;
            return "done";
        };

        expect(await gate.run("a", lasting(600))).toBe("done");
        expect(await gate.run("list", lasting(400), { counted: false })).toBe("done");
        expect(await gate.run("list", lasting(400), { counted: false })).toBe("done");
        // Had the list's 800 been counted, the time would be used already.
        expect(await gate.run("b", lasting(500))).toBe("done");
        await expect(gate.run("c", lasting(10))).rejects.toBeInstanceOf(DemoBusy);

        for (let read = 0; read < 10; read++)
            expect(await gate.run("list", lasting(10), { counted: false })).toBe("done");
    });

    it("still runs work that is not counted when it was waiting as the time ran out", async () => {
        let clock = 0;
        const gate = createDemoGate({
            running: 1,
            waiting: 5,
            startsPerMinute: 100,
            busyMs: 1_000,
            busyWindowMs: 5_000,
            now: () => clock,
        });
        const held = deferred<string>();

        const first = gate.run("a", () => held.promise);
        const counted = expect(gate.run("b", async () => "b")).rejects.toBeInstanceOf(DemoBusy);
        const list = gate.run("list", async () => "list", { counted: false });

        await settle();
        clock = 1_500;
        held.resolve("a");

        expect(await first).toBe("a");
        await counted;
        expect(await list).toBe("list");
    });
});
