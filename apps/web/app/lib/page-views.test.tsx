import { act, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useOutboundLinks, usePageViews, useTrackEvent } from "./page-views.ts";

describe("usePageViews", () => {
    function setup(initial: string) {
        const track = vi.fn();
        function Page() {
            usePageViews(track);
            return null;
        }
        const router = createMemoryRouter(
            [
                { path: "/projects/:projectId", element: <Page /> },
                { path: "/admin", element: <Page /> },
            ],
            { initialEntries: [initial] },
        );
        render(<RouterProvider router={router} />);
        return { track, router };
    }

    it("counts the first page and each navigation, as routes", async () => {
        const { track, router } = setup("/projects/p1");
        expect(track).toHaveBeenCalledWith("/projects/:projectId");

        // Same route, another project: still a page view of its own.
        await act(() => router.navigate("/projects/p2"));
        expect(track).toHaveBeenCalledTimes(2);
    });

    it("counts nothing on the operator screen", () => {
        const { track } = setup("/admin");
        expect(track).not.toHaveBeenCalled();
    });
});

describe("useTrackEvent", () => {
    function setup(initial: string) {
        const track = vi.fn();
        let send: ReturnType<typeof useTrackEvent> = () => {};
        function Page() {
            send = useTrackEvent(track);
            return null;
        }
        const router = createMemoryRouter(
            [
                { path: "/projects/:projectId", element: <Page /> },
                { path: "/admin", element: <Page /> },
            ],
            { initialEntries: [initial] },
        );
        render(<RouterProvider router={router} />);
        return { track, send: () => send };
    }

    it("sends with the masked path of the page it is on", () => {
        const { track, send } = setup("/projects/p1");
        send()("first_event_received", { kind: "web" });
        expect(track).toHaveBeenCalledWith("/projects/:projectId", "first_event_received", {
            kind: "web",
        });
    });

    it("sends nothing on the operator screen", () => {
        const { track, send } = setup("/admin");
        send()("signed_up");
        expect(track).not.toHaveBeenCalled();
    });
});

describe("useOutboundLinks", () => {
    it("sends an outbound click with the masked path of the page it happened on", () => {
        const track = vi.fn();
        function Page() {
            useOutboundLinks(useTrackEvent(track));
            return <a href="https://github.com/x">gh</a>;
        }
        const router = createMemoryRouter([{ path: "/projects/:projectId", element: <Page /> }], {
            initialEntries: ["/projects/p1"],
        });
        render(<RouterProvider router={router} />);
        document.addEventListener("click", (event) => event.preventDefault(), { once: true });
        screen.getByText("gh").click();
        expect(track).toHaveBeenCalledWith("/projects/:projectId", "outbound_link_clicked", {
            host: "github.com",
        });
    });
});
