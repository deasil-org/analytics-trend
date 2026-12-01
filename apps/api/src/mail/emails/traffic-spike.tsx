import { translator, type Locale } from "../../i18n/locale.ts";
import type { spikeWords } from "../../notifications/spike.ts";
import { ActionButton, Heading, Layout, NoticeFooter, Paragraph } from "./parts.tsx";

// A project's visitors reached twice its usual day: how many, against what, and for a website where they came from. The
// words are built once in notifications/spike.ts and shared with the text.
export function TrafficSpikeEmail(props: {
    locale: Locale;
    words: ReturnType<typeof spikeWords>;
    overviewUrl: string;
    unsubscribe: string;
    preferences: string;
}) {
    const t = translator(props.locale, "mail");
    const { words } = props;
    return (
        <Layout
            locale={props.locale}
            title={words.title}
            preview={words.preview}
            footer={
                <NoticeFooter
                    because={words.because}
                    unsubscribe={props.unsubscribe}
                    preferences={props.preferences}
                />
            }
        >
            <Heading>{words.title}</Heading>
            <Paragraph>{words.lead}</Paragraph>
            {words.cameFrom ? <Paragraph>{words.cameFrom}</Paragraph> : null}
            {words.landed ? <Paragraph>{words.landed}</Paragraph> : null}
            <ActionButton href={props.overviewUrl}>{t("spike.button")}</ActionButton>
            <Paragraph>{t("spike.bots")}</Paragraph>
        </Layout>
    );
}
