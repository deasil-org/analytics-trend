import type { Locale } from "../../i18n/locale.ts";
import { Heading, Layout, Note, Paragraph, SentBy } from "./parts.tsx";

// Sent to an account's Admins once it is deleted: which account, when and by
// whom, what went with it and what stays. Already in the recipient's language.
export function AccountDeletedEmail({
    locale,
    heading,
    paragraphs,
    note,
}: {
    locale: Locale;
    heading: string;
    paragraphs: string[];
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
            {note ? <Note>{note}</Note> : null}
        </Layout>
    );
}
