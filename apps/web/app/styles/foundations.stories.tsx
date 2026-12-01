import type { Meta, StoryObj } from "@storybook/react";
import { DARK, LIGHT } from "./tokens.ts";

// The tokens themselves, drawn from tokens.css through var(), with the hex
// values tokens.ts holds them to written beside each. Switch the theme in the
// toolbar to see Graphite.

const meta: Meta = { title: "Foundations" };
export default meta;

const kebab = (role: string) => role.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function Swatch({ role, light, dark }: { role: string; light: string; dark: string }) {
    return (
        <figure style={{ margin: 0 }}>
            <div
                aria-hidden="true"
                style={{
                    height: 56,
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border)",
                    background: `var(--${kebab(role)})`,
                }}
            />
            <figcaption style={{ marginTop: 6, fontSize: 12 }}>
                <code>--{kebab(role)}</code>
                <br />
                <span style={{ color: "var(--text-muted)" }}>
                    {light} · {dark}
                </span>
            </figcaption>
        </figure>
    );
}

export const Colours: StoryObj = {
    render: () => {
        const roles = Object.keys(LIGHT).filter(
            (role) => role !== "chart" && role !== "map",
        ) as (keyof typeof LIGHT)[];
        return (
            <div>
                <h1>Colours</h1>
                <p>
                    Light (Signal violet) · dark (Graphite). Every colour in the app is one of
                    these.
                </p>
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
                        gap: 16,
                    }}
                >
                    {roles.map((role) => (
                        <Swatch
                            key={role}
                            role={role}
                            light={String(LIGHT[role])}
                            dark={String(DARK[role])}
                        />
                    ))}
                </div>
                <h2>Chart series, in order</h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16 }}>
                    {LIGHT.chart.map((light, index) => (
                        <Swatch
                            key={light}
                            role={`chart${index + 1}`}
                            light={light}
                            dark={DARK.chart[index]!}
                        />
                    ))}
                </div>
            </div>
        );
    },
};

export const Type: StoryObj = {
    render: () => (
        <div style={{ display: "grid", gap: 12 }}>
            <h1 style={{ margin: 0 }}>Plus Jakarta Sans, for the interface</h1>
            <h2 style={{ margin: 0 }}>A section heading</h2>
            <p style={{ margin: 0, maxWidth: "var(--measure)" }}>
                Body text reads at the measure set in the tokens. Figures line up in columns: 4,910
                · 18,204 · 612.
            </p>
            <p className="muted" style={{ margin: 0 }}>
                Muted text, for notes and labels.
            </p>
            <p style={{ margin: 0, fontFamily: "var(--font-mono)" }}>
                IBM Plex Mono, for identifiers: popup_opened
            </p>
        </div>
    ),
};

export const Spacing: StoryObj = {
    render: () => (
        <div style={{ display: "grid", gap: 8 }}>
            {["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9"].map((step) => (
                <div key={step} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <code style={{ width: 48 }}>--{step}</code>
                    <div
                        aria-hidden="true"
                        style={{
                            height: 12,
                            width: `var(--${step})`,
                            background: "var(--accent)",
                            borderRadius: 3,
                        }}
                    />
                </div>
            ))}
        </div>
    ),
};

// What each colour token is for. Every role in tokens.ts has a line, so a new
// token without one shows as "—" here until it is given its job.
const ROLE: Record<string, string> = {
    surface: "The page, and inputs on it",
    surfaceRaised: "Cards, section bands, a hovered row",
    surfaceSidebar: "The dashboard's sidebar",
    border: "Hairlines between rows and around cards (decorative)",
    borderStrong: "The edge of a control someone has to find (3:1)",
    text: "Body text and headings",
    textMuted: "Labels, notes, secondary text",
    accent: "The primary action, the current tab's underline",
    accentHover: "The primary action under the pointer",
    accentText: "Text on the accent",
    accentSoft: "A selected option, a chip, an accent badge",
    accentSoftText: "Text on the soft accent",
    focus: "The keyboard focus ring",
    up: "A rise, written beside a figure",
    danger: "What destroys, and errors",
    brand: "The logo's square",
    onBrand: "The logo's points",
    codeSurface: "Code panels, dark in both themes",
    codeText: "Code",
    codeKeyword: "Code keywords; the code panel's tab underline",
    codeString: "Code strings",
    codeComment: "Code comments; a code panel's language label",
    codeFunction: "Code function names",
    codeControlSurface: "Buttons and rules inside a code panel",
    codeControlBorder: "The edge of a button inside a code panel",
    mapNone: "A map shape with no visitors",
};

type Row = { token: string; role: string; light: string; dark: string };

function tokenRows(): Row[] {
    const rows: Row[] = [];
    for (const key of Object.keys(LIGHT) as (keyof typeof LIGHT)[]) {
        const light = LIGHT[key];
        const dark = DARK[key];
        if (Array.isArray(light)) {
            light.forEach((value, index) =>
                rows.push({
                    token: `--${kebab(key)}-${index + 1}`,
                    role:
                        key === "chart"
                            ? `Chart series ${index + 1}, always the same kind of series`
                            : `Map band ${index + 1} of 5`,
                    light: value,
                    dark: (dark as readonly string[])[index]!,
                }),
            );
        } else {
            rows.push({
                token: `--${kebab(key)}`,
                role: ROLE[key] ?? "—",
                light: String(light),
                dark: String(dark),
            });
        }
    }
    return rows;
}

// Each swatch carries its own data-theme, so it shows that theme's value
// whichever theme the story is drawn in: tokens.css applies on any element
// marked with one.
function ThemeSwatch({ token, theme }: { token: string; theme: "light" | "dark" }) {
    return (
        <span
            data-theme={theme}
            aria-hidden="true"
            style={{
                display: "inline-block",
                width: 28,
                height: 28,
                borderRadius: 6,
                border: "1px solid var(--border-strong)",
                background: `var(${token})`,
                verticalAlign: "middle",
            }}
        />
    );
}

const cell = {
    padding: "10px 16px 10px 0",
    borderBottom: "1px solid var(--border)",
    textAlign: "left" as const,
    verticalAlign: "middle" as const,
};

export const TokenReference: StoryObj = {
    name: "Token reference",
    render: () => (
        <div>
            <h1>Token reference</h1>
            <p className="muted">
                Every colour token, what it is for, and its value in each theme. The swatches are
                drawn from tokens.css, light then dark.
            </p>
            <table
                style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, marginTop: 16 }}
            >
                <thead>
                    <tr style={{ color: "var(--text-muted)", fontSize: 13 }}>
                        <th style={cell}>Token</th>
                        <th style={cell}>Role</th>
                        <th style={cell}>Light (Signal violet)</th>
                        <th style={cell}>Dark (Graphite)</th>
                        <th style={cell}>Swatches</th>
                    </tr>
                </thead>
                <tbody>
                    {tokenRows().map((row) => (
                        <tr key={row.token}>
                            <td style={cell}>
                                <code>{row.token}</code>
                            </td>
                            <td style={cell}>{row.role}</td>
                            <td style={cell}>
                                <code>{row.light}</code>
                            </td>
                            <td style={cell}>
                                <code>{row.dark}</code>
                            </td>
                            <td style={{ ...cell, whiteSpace: "nowrap" }}>
                                <ThemeSwatch token={row.token} theme="light" />{" "}
                                <ThemeSwatch token={row.token} theme="dark" />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <h2 style={{ marginTop: 32 }}>Shape and type</h2>
            <table style={{ borderCollapse: "collapse", fontSize: 14, marginTop: 8 }}>
                <tbody>
                    {[
                        ["--radius", "14px", "Panels and cards"],
                        ["--radius-sm", "10px", "Controls: buttons, inputs, chips, tabs"],
                        ["--page", "1140px", "The one container width: header, sections, footer"],
                        ["--measure", "45.4em", "The longest line of running text"],
                        ["--font-ui", "Plus Jakarta Sans", "Everything"],
                        ["--font-mono", "IBM Plex Mono", "Code, event names, identifiers"],
                        ["--s1 … --s9", "4, 8, 12, 16, 24, 32, 48, 64, 96px", "The spacing scale"],
                    ].map(([token, value, role]) => (
                        <tr key={token}>
                            <td style={cell}>
                                <code>{token}</code>
                            </td>
                            <td style={cell}>{value}</td>
                            <td style={cell}>{role}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    ),
};

const ATTRIBUTES = [
    [
        "data-hovered",
        "The pointer is over it. Set by pointer only, never by touch, so a tap never leaves a hover behind.",
    ],
    ["data-focus-visible", "Keyboard focus. Draws the 2px focus ring; pointer focus does not."],
    [
        "data-focused",
        "Any focus. Text fields ring on this too, because a caret alone is easy to lose.",
    ],
    ["data-pressed", "Held down by pointer, Space or Enter."],
    ["data-selected", "Chosen: a ticked box, the current tab, the chosen segment."],
    ["data-disabled", "Cannot be used now. Drawn at reduced opacity with a not-allowed cursor."],
    ["data-invalid", "Its value is refused. The edge turns danger and the error is written below."],
    [
        'aria-current="page"',
        "The link to the page you are on, in tabs, segments and breadcrumbs that are links.",
    ],
];

export const StatesReference: StoryObj = {
    name: "States",
    render: () => (
        <div style={{ display: "grid", gap: 24 }}>
            <div>
                <h1>States</h1>
                <p className="muted">
                    React Aria reports interaction as data attributes, and every component's
                    stylesheet keys on them rather than on :hover and :focus, which fire on touch
                    and on pointer focus. Each component's AllStates story draws it in every state
                    that applies to it.
                </p>
            </div>
            <table style={{ borderCollapse: "collapse", fontSize: 14 }}>
                <tbody>
                    {ATTRIBUTES.map(([attribute, meaning]) => (
                        <tr key={attribute}>
                            <td style={{ ...cell, whiteSpace: "nowrap" }}>
                                <code>{attribute}</code>
                            </td>
                            <td style={cell}>{meaning}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {/* The states of every control are the component library's, shown in its
          own Storybook. */}
        </div>
    ),
};
