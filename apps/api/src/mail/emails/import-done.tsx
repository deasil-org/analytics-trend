import type { Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Note, Paragraph, SentBy } from "./parts.tsx";

// The email an import's end sends every Admin: finished, with
// the days it covers and how its numbers read, or stopped, with why.
export function ImportEmail({
    locale,
    heading,
    paragraphs,
    action,
    note,
}: {
    locale: Locale;
    heading: string;
    paragraphs: string[];
    action: { href: string; label: string };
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
            <ActionButton href={action.href}>{action.label}</ActionButton>
            {note ? <Note>{note}</Note> : null}
        </Layout>
    );
}
