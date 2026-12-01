import { translator, type Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Note, Paragraph, SentBy } from "./parts.tsx";

// within: an hour from the sign-in page, a day when an operator sends it.
// requestedOn: the late variant, which always gives a day.
export function ResetEmail({
    locale,
    link,
    within,
    requestedOn,
}: {
    locale: Locale;
    link: string;
    within: "hour" | "day";
    requestedOn?: string;
}) {
    const t = translator(locale, "mail");
    return (
        <Layout
            locale={locale}
            title={t("reset.title")}
            preview={
                requestedOn
                    ? t("late.preview")
                    : within === "hour"
                      ? t("reset.previewHour")
                      : t("reset.previewDay")
            }
            footer={<SentBy />}
        >
            <Heading>{t("reset.title")}</Heading>
            {requestedOn ? (
                <>
                    <Paragraph>{t("reset.askedLate", { day: requestedOn })}</Paragraph>
                    <Paragraph>{t("reset.stillNeed")}</Paragraph>
                </>
            ) : (
                <>
                    <Paragraph>{t("reset.asked")}</Paragraph>
                    <Paragraph>
                        {within === "hour" ? t("reset.withinHour") : t("reset.withinDay")}
                    </Paragraph>
                </>
            )}
            <ActionButton href={link}>{t("reset.button")}</ActionButton>
            <Note>{requestedOn ? t("reset.notYouLate") : t("reset.notYou")}</Note>
        </Layout>
    );
}
