import { Button } from "deasil-components";
import { useT } from "../i18n/react.tsx";
import { useDemo } from "../lib/demo.tsx";

// A report's Download CSV. In the demo it is there and
// switched off, with no address in it: on 2026-11-13 a crawler followed these
// links by the thousand, each one a whole report run again, and the demo's
// CSV addresses now answer 404 (demo-door.server.ts).
export function DownloadCsv({ href }: { href: string }) {
    const t = useT("dashboard");
    const demo = useDemo();
    if (demo) {
        return (
            <span className="download-off">
                <Button variant="outlined" isDisabled>
                    {t("downloadCsv")}
                </Button>
                <span className="muted">{t("notInDemo")}</span>
            </span>
        );
    }
    return (
        <a href={href} download>
            {t("downloadCsv")}
        </a>
    );
}
