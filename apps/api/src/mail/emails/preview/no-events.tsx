import { noEventsMail } from "../../../notifications/no-events.ts";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) =>
                noEventsMail({
                    locale,
                    to: "a@acme.com",
                    projectName: "Acme Clipper",
                    projectId: "p2",
                    accountName: "Acme",
                    appUrl: "https://analyticstrend.com",
                    unsubscribe: "https://analyticstrend.com/unsubscribe/sample",
                    lastAt: new Date("2026-10-05T14:00:00Z"),
                    timeZone: "UTC",
                }).email!
            }
        />
    );
}
