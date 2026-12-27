import { Button, Panel } from "deasil-components";
import { useT } from "../i18n/react.tsx";
import { useEffect, useState } from "react";
import { Form } from "react-router";

const keyFor = (accountId: string) => `report-offer:${accountId}`;

// The offer of the weekly report on the projects page, for a confirmed member
// whose report is off. "Not now" is remembered in this
// browser only: a convenience, not a setting. Decided after hydration, so the
// server's render and the browser's agree, and unreadable storage shows it.
export function ReportOffer({ accountId }: { accountId: string }) {
    const t = useT("dashboard");
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        let dismissed = false;
        try {
            dismissed = localStorage.getItem(keyFor(accountId)) !== null;
        } catch {
            // Blocked storage: offer it.
        }
        setVisible(!dismissed);
    }, [accountId]);

    if (!visible) return null;

    function dismiss() {
        try {
            localStorage.setItem(keyFor(accountId), String(Date.now()));
        } catch {
            // Hidden for this visit only.
        }
        setVisible(false);
    }

    return (
        <Panel heading={t("weeklyReport")}>
            <div className="inline-form">
                <p>{t("weeklyReportLead")}</p>
                <Form method="post" action="/account/notifications">
                    <input type="hidden" name="intent" value="weeklyReport" />
                    <input type="hidden" name="value" value="true" />
                    <Button type="submit">{t("turnOn")}</Button>
                </Form>
                <Button variant="outlined" onPress={dismiss}>
                    {t("notNow")}
                </Button>
            </div>
        </Panel>
    );
}
