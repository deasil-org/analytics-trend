import { eventsResumedMail } from "../../../notifications/no-events.ts";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) =>
                eventsResumedMail({
                    locale,
                    to: "a@acme.com",
                    projectName: "Acme Clipper",
                    projectId: "p2",
                    accountName: "Acme",
                    appUrl: "https://analyticstrend.com",
                    unsubscribe: "https://analyticstrend.com/unsubscribe/sample",
                    silentForMs: 51 * 3_600_000,
                }).email!
            }
        />
    );
}
