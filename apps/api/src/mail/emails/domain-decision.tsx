import { translator, type Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Paragraph, Quote, SentBy } from "./parts.tsx";

export function DomainDecisionEmail(props: {
    locale: Locale;
    accountName: string;
    domain: string;
    decision: { approved: true } | { approved: false; reason: string };
    domainsUrl: string;
}) {
    const t = translator(props.locale, "mail");
    const names = { domain: props.domain, account: props.accountName };
    if (props.decision.approved) {
        const title = t("domainDecision.approved.title", names);
        return (
            <Layout
                locale={props.locale}
                title={title}
                preview={t("domainDecision.approved.preview", names)}
                footer={<SentBy />}
            >
                <Heading>{title}</Heading>
                <Paragraph>{t("domainDecision.approved.lead", names)}</Paragraph>
                <Paragraph>{t("domainDecision.approved.external")}</Paragraph>
                <ActionButton href={props.domainsUrl}>{t("domainDecision.button")}</ActionButton>
            </Layout>
        );
    }
    const title = t("domainDecision.declined.title", names);
    return (
        <Layout
            locale={props.locale}
            title={title}
            preview={t("domainDecision.declined.preview", names)}
            footer={<SentBy />}
        >
            <Heading>{title}</Heading>
            <Paragraph>{t("domainDecision.declined.lead", names)}</Paragraph>
            {/* The operator's own words, set off from ours. */}
            <Quote>{props.decision.reason}</Quote>
            <Paragraph>{t("domainDecision.declined.dns")}</Paragraph>
            <ActionButton href={props.domainsUrl}>{t("domainDecision.button")}</ActionButton>
        </Layout>
    );
}
