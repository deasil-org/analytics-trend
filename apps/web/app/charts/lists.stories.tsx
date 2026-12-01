import type { Meta, StoryObj } from "@storybook/react";
import { BarList } from "./bar-list.tsx";
import { Sparkline } from "./sparkline.tsx";
import { StatTile } from "./stat-tile.tsx";

const meta: Meta = { title: "Charts/Lists and figures" };
export default meta;

const sources = [
    { label: "Google", value: 2104 },
    { label: "Direct", value: 1311 },
    { label: "Pinterest", value: 604 },
    { label: "thatblog.com", value: 377 },
    { label: "Bing", value: 241 },
    ...Array.from({ length: 41 }, (_, i) => ({
        label: `site-${i + 1}.example`,
        value: 6 + (i % 7),
    })),
];
const total = sources.reduce((sum, row) => sum + row.value, 0);

const list = { title: "Top sources", labelHeading: "Source", valueHeading: "Visitors" };

export const BarListFirstEvent: StoryObj = {
    render: () => (
        <BarList
            {...list}
            rows={[]}
            total={0}
            status={{ kind: "first-run", installHref: "/projects/example/setup" }}
        />
    ),
};
export const BarListShort: StoryObj = {
    render: () => (
        <BarList
            {...list}
            rows={[
                { label: "Google", value: 3 },
                { label: "Direct", value: 1 },
            ]}
            total={4}
        />
    ),
};
export const BarListLong: StoryObj = {
    render: () => <BarList {...list} rows={sources} total={total} />,
};
export const BarListLoading: StoryObj = {
    render: () => <BarList {...list} rows={[]} total={0} status={{ kind: "loading" }} />,
};

export const StatTiles: StoryObj = {
    render: () => (
        <dl
            style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: 12,
            }}
        >
            <StatTile
                label="Visitors"
                value={4910}
                previous={4384}
                period="previous 30 days"
                note="Last 30 days"
            />
            <StatTile
                label="New visitors"
                value={1204}
                previous={1310}
                period="previous 30 days"
                note="Last 30 days"
            />
            <StatTile label="Events" value={18204} note="Last 30 days" period="previous 30 days" />
        </dl>
    ),
};

export const Sparklines: StoryObj = {
    render: () => (
        <table>
            <caption>Events per day, last 14 days</caption>
            <tbody>
                <tr>
                    <th scope="row">page_view</th>
                    <td>
                        <Sparkline
                            label="page_view trend"
                            points={[12, 18, 15, 22, 28, 26, 34, 30, 31, 38, 36, 41, 39, 45]}
                        />
                    </td>
                </tr>
                <tr>
                    <th scope="row">quiet_event</th>
                    <td>
                        <Sparkline label="quiet_event trend" points={Array(14).fill(0)} />
                    </td>
                </tr>
            </tbody>
        </table>
    ),
};
