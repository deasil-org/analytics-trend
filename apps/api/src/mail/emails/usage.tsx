import { translator, type Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Paragraph, SentBy } from "./parts.tsx";

// A usage warning or a pause. Service email about
// the account, so it has no unsubscribe: the words are built in
// plans/usage-mail.ts and shared with the text version.
export function UsageEmail(props: {
    locale: Locale;
    title: string;
    lines: string[];
    usageUrl: string;
}) {
    return (
        <Layout
            locale={props.locale}
            title={props.title}
            preview={props.lines[0]!}
            footer={<SentBy />}
        >
            <Heading>{props.title}</Heading>
            {props.lines.map((line) => (
                <Paragraph key={line}>{line}</Paragraph>
            ))}
            <ActionButton href={props.usageUrl}>
                {translator(props.locale, "mail")("usage.button")}
            </ActionButton>
        </Layout>
    );
}
