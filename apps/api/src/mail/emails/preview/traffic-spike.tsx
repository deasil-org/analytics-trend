import { spikeMail } from "../../../notifications/spike.ts";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) =>
                spikeMail({
                    locale,
                    to: "a@acme.com",
                    projectName: "Acme Store",
                    projectId: "p1",
                    accountName: "Acme",
                    appUrl: "https://analyticstrend.com",
                    unsubscribe: "https://analyticstrend.com/unsubscribe/sample",
                    people: "visitors",
                    today: 1240,
                    usual: 400,
                    sources: [
                        { value: "Hacker News", visitors: 610 },
                        { value: "Google", visitors: 220 },
                        { value: "(direct)", visitors: 180 },
                    ],
                    entries: [
                        { value: "/blog/launch", visitors: 700 },
                        { value: "/", visitors: 300 },
                        { value: "/pricing", visitors: 90 },
                    ],
                }).email!
            }
        />
    );
}
