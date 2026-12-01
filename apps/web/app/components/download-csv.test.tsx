import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DemoProvider } from "../lib/demo.tsx";
import { renderRoute } from "../lib/render.tsx";
import { DownloadCsv } from "./download-csv.tsx";

describe("DownloadCsv", () => {
    it("is a download link on a member's project", () => {
        renderRoute(<DownloadCsv href="/projects/p-site/pages.csv?range=7" />);
        const link = screen.getByRole("link", { name: "Download CSV" });
        expect(link).toHaveAttribute("href", "/projects/p-site/pages.csv?range=7");
        expect(link).toHaveAttribute("download");
    });

    // On 2026-11-13 a crawler asked the demo for thousands of CSVs, each one a
    // whole report run again. The demo's CSV addresses answer 404
    // (demo-door.server.ts), so the demo draws no link to one.
    it("is switched off in the demo, with no address for a crawler to follow", () => {
        const { container } = renderRoute(
            <DemoProvider value={true}>
                <DownloadCsv href="/projects/p-demo/pages.csv?range=7" />
            </DemoProvider>,
        );
        expect(screen.queryByRole("link")).toBeNull();
        expect(container.innerHTML).not.toContain(".csv");
        expect(screen.getByRole("button", { name: /Download CSV/ })).toBeDisabled();
        expect(screen.getByText("Not available in the demo")).toBeTruthy();
    });

    it("says why in the page's language", () => {
        renderRoute(
            <DemoProvider value={true}>
                <DownloadCsv href="/fr/projects/p-demo/pages.csv" />
            </DemoProvider>,
            { locale: "fr" },
        );
        expect(screen.getByRole("button", { name: /Télécharger le CSV/ })).toBeDisabled();
        expect(screen.getByText("Non disponible dans la démo")).toBeTruthy();
    });
});
