import { Button, Link } from "deasil-components";
import { useT } from "../i18n/react.tsx";
import { useEffect, useState } from "react";
import { warningText, type Warning } from "./allowed-origins.tsx";

const WEEK_MS = 7 * 86_400_000;
const keyFor = (projectId: string) => `origin-notice:${projectId}`;

// The allowed-domains warning on a project's overview. Dismissing it hides it for a week, in this browser only: a
// convenience, not a setting. Decided after hydration, so the server's render
// and the browser's agree, and storage that cannot be read just shows it.
export function OriginNotice({ warning, projectId }: { warning: Warning; projectId: string }) {
    const t = useT("dashboard");
    const tp = useT("projects");
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        if (!warning) return;
        let dismissedAt = 0;
        try {
            dismissedAt = Number(localStorage.getItem(keyFor(projectId)) ?? 0);
        } catch {
            // Blocked storage: show it.
        }
        setVisible(Date.now() - dismissedAt > WEEK_MS);
    }, [warning, projectId]);

    if (!warning || !visible) return null;

    function dismiss() {
        try {
            localStorage.setItem(keyFor(projectId), String(Date.now()));
        } catch {
            // Hidden for this visit only.
        }
        setVisible(false);
    }

    return (
        <div className="panel panel-warning" role="status">
            <div className="panel-body inline-form">
                <p>
                    {warningText(warning, tp)}{" "}
                    <Link href={`/projects/${projectId}/settings#allowed-origins`}>
                        {t("allowedDomains")}
                    </Link>
                </p>
                <Button variant="outlined" onPress={dismiss}>
                    {t("dismissForAWeek")}
                </Button>
            </div>
        </div>
    );
}
