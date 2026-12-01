import type { Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Note, Paragraph, SentBy } from "./parts.tsx";

// The emails about a login's two-factor sign-in: the
// same few parts, so they read alike, each already in the recipient's
// language. None ever carries a code.
export function TwoFactorEmail({
    locale,
    heading,
    paragraphs,
    action,
    note,
}: {
    locale: Locale;
    heading: string;
    paragraphs: string[];
    action?: { href: string; label: string };
    note?: string;
}) {
    return (
        <Layout
            locale={locale}
            title={heading}
            preview={paragraphs[0] ?? heading}
            footer={<SentBy />}
        >
            <Heading>{heading}</Heading>
            {paragraphs.map((paragraph) => (
                <Paragraph key={paragraph}>{paragraph}</Paragraph>
            ))}
            {action ? <ActionButton href={action.href}>{action.label}</ActionButton> : null}
            {note ? <Note>{note}</Note> : null}
        </Layout>
    );
}
