import type { Locale } from "../../i18n/locale.ts";
import type { storageNoticeWords } from "../../notifications/storage-notice.ts";
import { Heading, Layout, Note, Paragraph, SentBy, TextLink } from "./parts.tsx";

// The one-time notice that website visitors are now counted with nothing
// stored: what changes in the account, and the docs page on when to turn
// Storage on, the only link. The words are built once in
// notifications/storage-notice.ts and shared with the text.
export function StorageNoticeEmail({
    locale,
    words,
    storagePage,
}: {
    locale: Locale;
    words: ReturnType<typeof storageNoticeWords>;
    storagePage: string;
}) {
    return (
        <Layout locale={locale} title={words.subject} preview={words.lead} footer={<SentBy />}>
            <Heading>{words.subject}</Heading>
            <Paragraph>{words.lead}</Paragraph>
            <Paragraph>{words.changes}</Paragraph>
            <Paragraph>{`• ${words.same}`}</Paragraph>
            <Paragraph>{`• ${words.off}`}</Paragraph>
            <Paragraph>{words.turnOn}</Paragraph>
            <Paragraph>
                <TextLink href={storagePage}>{words.when}</TextLink>
            </Paragraph>
            <Paragraph>{words.nothingElse}</Paragraph>
            <Note>{words.because}</Note>
        </Layout>
    );
}
