import { translator, type Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, NoticeFooter, Paragraph } from "./parts.tsx";

// The one follow-up to a no-events alert: events are arriving again.
export function EventsResumedEmail(props: {
    locale: Locale;
    projectName: string;
    accountName: string;
    silentFor: string;
    overviewUrl: string;
    unsubscribe: string;
    preferences: string;
}) {
    const t = translator(props.locale, "mail");
    const values = {
        project: props.projectName,
        account: props.accountName,
        duration: props.silentFor,
    };
    return (
        <Layout
            locale={props.locale}
            title={t("resumed.title")}
            preview={t("resumed.preview", values)}
            footer={
                <NoticeFooter
                    because={t("noEvents.because", values)}
                    unsubscribe={props.unsubscribe}
                    preferences={props.preferences}
                />
            }
        >
            <Heading>{t("resumed.title")}</Heading>
            <Paragraph>{t("resumed.lead", values)}</Paragraph>
            <ActionButton href={props.overviewUrl}>{t("resumed.button", values)}</ActionButton>
        </Layout>
    );
}
