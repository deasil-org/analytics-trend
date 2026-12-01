import { translator, type Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Paragraph, SentBy } from "./parts.tsx";

// A billing email: a trial ending, the lifecycle of an
// account with no plan, or a payment problem. Service email about the
// account, so it has no unsubscribe; the words are built in billing/mail.ts
// and shared with the text version.
export function BillingEmail(props: {
    locale: Locale;
    title: string;
    lines: string[];
    actionUrl: string;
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
            <ActionButton href={props.actionUrl}>
                {translator(props.locale, "mail")("billing.button")}
            </ActionButton>
        </Layout>
    );
}
