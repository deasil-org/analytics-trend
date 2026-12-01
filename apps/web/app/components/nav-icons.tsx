import type { Section } from "../lib/dashboard.ts";

// The sidebar's glyphs, one per page, drawn as inline SVG in currentColor so
// each follows its link's colour in both themes and in the selected state.
// They are decoration beside a word that already names the page: hidden from
// assistive technology, and carrying no text of their own, so a link's name
// stays exactly its label.

type Glyph = React.ReactNode;

const SECTION_GLYPHS: Record<Section, Glyph> = {
    overview: (
        <>
            <rect x="2" y="2" width="12" height="12" rx="2" />
            <path d="M5.5 11V8M8 11V5M10.5 11V7" />
        </>
    ),
    pages: (
        <>
            <path d="M4 2h5l3 3v9H4z" />
            <path d="M9 2v3h3M6 8.5h4M6 11h4" />
        </>
    ),
    screens: (
        <>
            <rect x="4.5" y="1.5" width="7" height="13" rx="1.5" />
            <path d="M7 12.2h2" />
        </>
    ),
    sources: (
        <>
            <circle cx="4" cy="8" r="1.6" />
            <circle cx="12" cy="3.8" r="1.6" />
            <circle cx="12" cy="12.2" r="1.6" />
            <path d="M5.5 7.2l5-2.6M5.5 8.8l5 2.6" />
        </>
    ),
    referrals: (
        <>
            <path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.8.8" />
            <path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l.8-.8" />
        </>
    ),
    events: <path d="M9 1.8L3.5 9h4L7 14.2 12.5 7h-4z" />,
    goals: (
        <>
            <circle cx="8" cy="8" r="6" />
            <circle cx="8" cy="8" r="3.2" />
            <circle cx="8" cy="8" r="0.6" />
        </>
    ),
    funnels: <path d="M2.5 3h11l-4.2 5.2V13l-2.6-1.3V8.2z" />,
    journeys: (
        <>
            <circle cx="4" cy="3.5" r="1.5" />
            <circle cx="12" cy="3.5" r="1.5" />
            <circle cx="8" cy="12.5" r="1.5" />
            <path d="M4 5v1.5c0 1.5 4 2 4 4.5M12 5v1.5c0 1.5-4 2-4 4.5" />
        </>
    ),
    locations: (
        <>
            <circle cx="8" cy="8" r="6" />
            <path d="M2 8h12M8 2c1.7 1.7 2.5 3.7 2.5 6S9.7 12.3 8 14M8 2C6.3 3.7 5.5 5.7 5.5 8s.8 4.3 2.5 6" />
        </>
    ),
    devices: (
        <>
            <rect x="1.8" y="3" width="9" height="7" rx="1" />
            <path d="M4 12.8h4.5" />
            <rect x="10.5" y="6" width="4" height="7.5" rx="1" />
        </>
    ),
    versions: <path d="M6 2.5l-1.5 11M11.5 2.5L10 13.5M3 5.8h10.5M2.5 10.2H13" />,
    retention: (
        <>
            <path d="M3 6.5a5 5 0 0 1 9-2.2M13 9.5a5 5 0 0 1-9 2.2" />
            <path d="M12.3 1.8v2.8H9.5M3.7 14.2v-2.8h2.8" />
        </>
    ),
    setup: <path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" />,
    settings: (
        <>
            <path d="M2.5 4.5h6M11.5 4.5h2M2.5 11.5h2M7.5 11.5h6" />
            <circle cx="10" cy="4.5" r="1.5" />
            <circle cx="6" cy="11.5" r="1.5" />
        </>
    ),
};

export type AccountGlyph =
    | "general"
    | "usage"
    | "billing"
    | "members"
    | "notifications"
    | "tokens"
    | "domains";

const ACCOUNT_GLYPHS: Record<AccountGlyph, Glyph> = {
    general: (
        <>
            <rect x="3" y="2" width="10" height="12" rx="1" />
            <path d="M6 5h1M9 5h1M6 8h1M9 8h1M7 14v-3h2v3" />
        </>
    ),
    usage: (
        <>
            <path d="M2.5 11a5.5 5.5 0 1 1 11 0" />
            <path d="M8 11l2.6-3.4" />
        </>
    ),
    billing: (
        <>
            <rect x="1.8" y="3.5" width="12.4" height="9" rx="1.5" />
            <path d="M1.8 6.5h12.4M4.5 10h2.5" />
        </>
    ),
    members: (
        <>
            <circle cx="6" cy="5.5" r="2.3" />
            <path d="M2 13.5c.4-2.4 2-3.6 4-3.6s3.6 1.2 4 3.6" />
            <path d="M10.5 3.4a2.2 2.2 0 0 1 0 4.2M12 9.9c1.1.4 1.8 1.6 2 3.6" />
        </>
    ),
    notifications: (
        <>
            <path d="M4 11V7.2a4 4 0 0 1 8 0V11l1.2 1.5H2.8z" />
            <path d="M6.6 14a1.5 1.5 0 0 0 2.8 0" />
        </>
    ),
    tokens: (
        <>
            <circle cx="5.2" cy="10.8" r="2.7" />
            <path d="M7.2 8.8L13 3M11 5l1.5 1.5M9.6 6.4l1.2 1.2" />
        </>
    ),
    domains: (
        <>
            <circle cx="8" cy="8" r="2.4" />
            <path d="M10.4 8v1a1.8 1.8 0 0 0 3.6 0V8a6 6 0 1 0-2.4 4.8" />
        </>
    ),
};

function Svg({ children }: { children: Glyph }) {
    return (
        <svg
            aria-hidden="true"
            focusable="false"
            className="nav-icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {children}
        </svg>
    );
}

export function SectionIcon({ section }: { section: Section }) {
    return <Svg>{SECTION_GLYPHS[section]}</Svg>;
}

export function AccountIcon({ glyph }: { glyph: AccountGlyph }) {
    return <Svg>{ACCOUNT_GLYPHS[glyph]}</Svg>;
}

// The two-way chevron of a switcher that opens a list of accounts.
export function UpDown() {
    return (
        <Svg>
            <path d="M5 6l3-3 3 3M5 10l3 3 3-3" />
        </Svg>
    );
}
