import { usageMail } from "../../../plans/usage-mail.ts";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) =>
                usageMail({
                    locale,
                    to: "a@acme.com",
                    accountName: "Acme",
                    level: "100",
                    plan: "starter",
                    events: 104_000,
                    resumesOn: new Date("2026-11-01T00:00:00Z"),
                    fits: "growth",
                    overLastMonth: false,
                    appUrl: "https://analyticstrend.com",
                }).email!
            }
        />
    );
}
