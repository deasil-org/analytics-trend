import { weeklyReportMail, type ProjectWeek } from "../../../notifications/weekly-report.ts";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`. The preview server shows
// the cid: logo as a broken image; sent mail carries it inline.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) =>
                weeklyReportMail({
                    locale,
                    to: "a@acme.com",
                    accountName: "Acme",
                    week: {
                        monday: new Date("2026-10-05T00:00:00Z"),
                        sunday: new Date("2026-10-11T00:00:00Z"),
                    },
                    appUrl: "https://analyticstrend.com",
                    unsubscribe: "https://analyticstrend.com/unsubscribe/sample",
                    projects: PROJECTS,
                }).email!
            }
        />
    );
}

const PROJECTS: ProjectWeek[] = [
    {
        id: "p1",
        name: "Acme Store",
        kind: "web",
        visitors: 2481,
        previousVisitors: 2103,
        events: 9320,
        topEvents: [
            { name: "page_view", count: 7040 },
            { name: "add_to_cart", count: 611 },
            { name: "newsletter_signup", count: 94 },
        ],
        installs: 0,
        uninstalls: 0,
        sources: [
            { value: "Google", visitors: 1102 },
            { value: null, visitors: 804 },
            { value: "Pinterest", visitors: 233 },
        ],
        quiet: false,
    },
    {
        id: "p2",
        name: "Acme Clipper",
        kind: "extension",
        visitors: 612,
        previousVisitors: 638,
        events: 3100,
        topEvents: [{ name: "popup_opened", count: 2900 }],
        installs: 48,
        uninstalls: 11,
        sources: [],
        quiet: false,
    },
    {
        id: "p3",
        name: "Acme Blog",
        kind: "web",
        visitors: 0,
        previousVisitors: 0,
        events: 0,
        topEvents: [],
        installs: 0,
        uninstalls: 0,
        sources: [],
        quiet: true,
    },
];
