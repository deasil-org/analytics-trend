import {
    Body,
    Button,
    Column,
    Container,
    Head,
    Heading as EmailHeading,
    Html,
    Img,
    Link,
    Preview,
    Row,
    Text,
} from "@react-email/components";
import { isHosted } from "../../edition.ts";
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { translator, type Locale } from "../../i18n/locale.ts";
import { LOGO_CID } from "../logo.ts";

// The frame every AnalyticsTrend email shares: the
// logo above a white card on the dashboard's lavender page, the footer below.
// Colours are the dashboard's tokens (apps/web/app/styles/tokens.css); the
// dark set is applied by mail apps that honour prefers-color-scheme. Every
// value reaches the markup as a React child, so it is escaped; nothing here
// loads from anywhere.

export const SITE_URL = "https://analyticstrend.com";

// Who an email says sent it, in its footer: analyticstrend.com, in the reader's
// language, or a self-hosted copy's own address and name (edition.ts). Read
// when the email is drawn, so a test can change the environment first.
export function mailSite(
    env: NodeJS.ProcessEnv = process.env,
    locale: string = "en",
): { href: string; label: string } {
    if (isHosted(env))
        return {
            href: locale === "en" ? SITE_URL : `${SITE_URL}/${locale}`,
            label: "analyticstrend.com",
        };
    return {
        href: (env.APP_URL ?? "").trim().replace(/\/+$/, ""),
        label: env.ORGANISATION_NAME?.trim() ?? "",
    };
}

export const LIGHT = {
    text: "#1d1640",
    muted: "#6b6590",
    accent: "#6a4cff",
    onAccent: "#ffffff",
    link: "#694afd",
    page: "#f8f6ff",
    card: "#ffffff",
    border: "#e7e2fb",
    up: "#008151",
    down: "#d92d20",
} as const;

const DARK = {
    text: "#eceef2",
    muted: "#9a9ea8",
    accent: "#9d86ff",
    onAccent: "#111214",
    link: "#c9bcff",
    page: "#111214",
    card: "#1b1c20",
    border: "#2a2c31",
    up: "#4fd49a",
    down: "#f87171",
} as const;

const SANS = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const MONO = 'Menlo, Consolas, "Liberation Mono", monospace';

// Written by us, never from a value: no account or project name reaches CSS.
const STYLE = `
:root { color-scheme: light dark; supported-color-schemes: light dark; }
body { background-color: ${LIGHT.page}; }
@media (prefers-color-scheme: dark) {
  .at-page { background-color: ${DARK.page} !important; }
  .at-card { background-color: ${DARK.card} !important; border-color: ${DARK.border} !important; }
  .at-text { color: ${DARK.text} !important; }
  .at-muted { color: ${DARK.muted} !important; }
  .at-link { color: ${DARK.link} !important; }
  .at-button { background-color: ${DARK.accent} !important; color: ${DARK.onAccent} !important; }
  .at-up { color: ${DARK.up} !important; }
  .at-down { color: ${DARK.down} !important; }
  .at-rule { border-color: ${DARK.border} !important; }
}
@media (max-width: 480px) {
  .at-stat { display: block !important; width: 100% !important; padding: 0 0 12px !important; }
}
`;

// The recipient's language, which Layout sets for the
// frame's own words below it: the button's fallback and the footers.
const MailLocale = createContext<Locale>("en");
const useFrame = () => {
    const locale = useContext(MailLocale);
    return { locale, t: translator(locale, "mail") };
};

const muted = {
    color: LIGHT.muted,
    fontSize: "13px",
    lineHeight: "20px",
    margin: "0 0 14px",
} as const;
// Words wrap between words; a bare address, one long run, may break anywhere.
const linkStyle = {
    color: LIGHT.link,
    textDecoration: "underline",
    overflowWrap: "anywhere",
} as const;
const addressStyle = { ...linkStyle, wordBreak: "break-all" } as const;

// Space around something, kept on a table cell: Outlook's Word engine
// ignores padding and margin on a <table>, which is where React Email's
// Section puts them. className and style go on the table (colours, borders);
// padding goes on the cell.
export function Box({
    className,
    style,
    padding,
    children,
}: {
    className?: string;
    style?: CSSProperties;
    padding: string;
    children: ReactNode;
}) {
    return (
        <Row className={className} style={style}>
            <Column style={{ padding }}>{children}</Column>
        </Row>
    );
}

// title: the document's title, which a mail app shows when the message is
// opened on its own; each template gives its heading. locale: the
// recipient's language.
export function Layout({
    locale,
    title,
    preview,
    footer,
    children,
}: {
    locale: Locale;
    title: string;
    preview: string;
    footer: ReactNode;
    children: ReactNode;
}) {
    return (
        <MailLocale.Provider value={locale}>
            <Html lang={locale} dir="ltr">
                <Head>
                    <title>{title}</title>
                    <meta name="color-scheme" content="light dark" />
                    <meta name="supported-color-schemes" content="light dark" />
                    <style>{STYLE}</style>
                </Head>
                <Preview>{preview}</Preview>
                {/* React Email's Body copies its style onto a cell inside it, which no
            class reaches, so the page colour lives on the box below and,
            through the stylesheet, on the body itself: dark mode switches both. */}
                <Body className="at-page" style={{ margin: 0, padding: 0, fontFamily: SANS }}>
                    <Box
                        className="at-page"
                        style={{ backgroundColor: LIGHT.page }}
                        padding="24px 12px"
                    >
                        <Container style={{ maxWidth: "560px", width: "100%", margin: "0 auto" }}>
                            <Box padding="0 4px 16px">
                                {/* The wordmark beside it names the brand, as on the web, so the
                    image says nothing more, and a blocked image costs nothing. */}
                                <Img
                                    src={`cid:${LOGO_CID}`}
                                    width="28"
                                    height="28"
                                    alt=""
                                    style={{
                                        display: "inline-block",
                                        verticalAlign: "middle",
                                        border: 0,
                                    }}
                                />
                                <span
                                    className="at-text"
                                    style={{
                                        display: "inline-block",
                                        verticalAlign: "middle",
                                        marginLeft: "8px",
                                        fontSize: "17px",
                                        fontWeight: 700,
                                        color: LIGHT.text,
                                    }}
                                >
                                    AnalyticsTrend
                                </span>
                            </Box>
                            <Box
                                className="at-card"
                                style={{
                                    backgroundColor: LIGHT.card,
                                    border: `1px solid ${LIGHT.border}`,
                                    borderRadius: "12px",
                                }}
                                padding="26px 24px"
                            >
                                {children}
                            </Box>
                            <Box padding="16px 4px 0">{footer}</Box>
                        </Container>
                    </Box>
                </Body>
            </Html>
        </MailLocale.Provider>
    );
}

export function Heading({ children }: { children: ReactNode }) {
    return (
        <EmailHeading
            as="h1"
            className="at-text"
            style={{
                color: LIGHT.text,
                fontSize: "21px",
                lineHeight: "28px",
                fontWeight: 700,
                margin: "0 0 14px",
                overflowWrap: "anywhere",
            }}
        >
            {children}
        </EmailHeading>
    );
}

export function Paragraph({ children }: { children: ReactNode }) {
    return (
        <Text
            className="at-text"
            style={{
                color: LIGHT.text,
                fontSize: "15px",
                lineHeight: "24px",
                margin: "0 0 14px",
                overflowWrap: "anywhere",
            }}
        >
            {children}
        </Text>
    );
}

export function Note({ children }: { children: ReactNode }) {
    return (
        <Text className="at-muted" style={{ ...muted, overflowWrap: "anywhere" }}>
            {children}
        </Text>
    );
}

// A decline reason, set off from our own words.
export function Quote({ children }: { children: ReactNode }) {
    return (
        <Box padding="0 0 14px">
            <Box
                className="at-rule"
                style={{ borderLeft: `3px solid ${LIGHT.border}` }}
                padding="2px 0 2px 14px"
            >
                <Text
                    className="at-text"
                    style={{
                        color: LIGHT.text,
                        fontSize: "15px",
                        lineHeight: "24px",
                        margin: 0,
                        overflowWrap: "anywhere",
                    }}
                >
                    {children}
                </Text>
            </Box>
        </Box>
    );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <Link href={href} className="at-link" style={linkStyle}>
            {children}
        </Link>
    );
}

// The one thing the email asks for, then the same link written out, for a
// mail app that strips buttons. React Email sets the label at 120% of 15px,
// 18 pixels, so 13 above and below make the 44-pixel target.
export function ActionButton({ href, children }: { href: string; children: ReactNode }) {
    const { t } = useFrame();
    return (
        <>
            <Box padding="20px 0">
                <Button
                    href={href}
                    className="at-button"
                    style={{
                        backgroundColor: LIGHT.accent,
                        color: LIGHT.onAccent,
                        fontSize: "15px",
                        lineHeight: "20px",
                        fontWeight: 600,
                        padding: "13px 22px",
                        borderRadius: "8px",
                        textDecoration: "none",
                        display: "inline-block",
                        // A long project name wraps inside the button, not past the card.
                        overflowWrap: "anywhere",
                    }}
                >
                    {children}
                </Button>
            </Box>
            <Text className="at-muted" style={muted}>
                {t("frame.buttonNotWorking")}
                <br />
                <Link href={href} className="at-link" style={addressStyle}>
                    {href}
                </Link>
            </Text>
        </>
    );
}

const foot = {
    color: LIGHT.muted,
    fontSize: "12px",
    lineHeight: "18px",
    margin: 0,
    overflowWrap: "anywhere",
} as const;
// Underlined, because beside muted text the link colour alone is no signal.
const footLink = { color: LIGHT.link, textDecoration: "underline" } as const;

export function SentBy() {
    const { locale, t } = useFrame();
    const site = mailSite(process.env, locale);
    return (
        <Text className="at-muted" style={foot}>
            {`${t("frame.sentBy")} ·`}{" "}
            <Link href={site.href} className="at-link" style={footLink}>
                {site.label}
            </Link>
        </Text>
    );
}

export function NoticeFooter({
    because,
    unsubscribe,
    preferences,
}: {
    because: string;
    unsubscribe: string;
    preferences: string;
}) {
    const { t } = useFrame();
    return (
        <Text className="at-muted" style={foot}>
            {t("frame.because", { because })}{" "}
            <Link href={unsubscribe} className="at-link" style={footLink}>
                {t("frame.turnOff")}
            </Link>
            {" · "}
            <Link href={preferences} className="at-link" style={footLink}>
                {t("frame.chooseEmails")}
            </Link>
        </Text>
    );
}
