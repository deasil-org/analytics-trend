import { translator, type Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, NoticeFooter, Paragraph, TextLink } from "./parts.tsx";

// A project that was receiving events has had none for 24 hours: where to look first, and what usually causes it. lastAt is
// already written in the account's zone and the recipient's language.
export function NoEventsEmail(props: {
    locale: Locale;
    projectName: string;
    accountName: string;
    lastAt: string;
    eventsUrl: string;
    setupUrl: string;
    unsubscribe: string;
    preferences: string;
}) {
    const t = translator(props.locale, "mail");
    const values = { project: props.projectName, account: props.accountName, when: props.lastAt };
    const title = t("noEvents.title", values);
    return (
        <Layout
            locale={props.locale}
            title={title}
            preview={t("noEvents.preview", values)}
            footer={
                <NoticeFooter
                    because={t("noEvents.because", values)}
                    unsubscribe={props.unsubscribe}
                    preferences={props.preferences}
                />
            }
        >
            <Heading>{title}</Heading>
            <Paragraph>{t("noEvents.lead", values)}</Paragraph>
            <Paragraph>{t("noEvents.causes")}</Paragraph>
            <ActionButton href={props.eventsUrl}>{t("noEvents.button")}</ActionButton>
            <Paragraph>
                <TextLink href={props.setupUrl}>{t("noEvents.setup")}</TextLink>
            </Paragraph>
            <Paragraph>{t("noEvents.onceMore")}</Paragraph>
        </Layout>
    );
}
