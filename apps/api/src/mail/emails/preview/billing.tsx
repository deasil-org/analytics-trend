import { billingMail } from "../../../billing/mail.ts";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) =>
                billingMail({
                    locale,
                    to: "a@acme.com",
                    accountName: "Acme",
                    kind: "stopped",
                    date: new Date("2026-04-02T00:00:00Z"),
                    appUrl: "https://analyticstrend.com",
                }).email!
            }
        />
    );
}
