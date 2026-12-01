import { translator, type Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Note, Paragraph, SentBy } from "./parts.tsx";

// Nothing a person typed reaches this email, not even an account name. requestedOn: the late variant, sent days after it was asked.
export function ConfirmationEmail({
    locale,
    link,
    requestedOn,
}: {
    locale: Locale;
    link: string;
    requestedOn?: string;
}) {
    const t = translator(locale, "mail");
    return (
        <Layout
            locale={locale}
            title={t("confirmation.title")}
            preview={requestedOn ? t("late.preview") : t("confirmation.preview")}
            footer={<SentBy />}
        >
            <Heading>{t("confirmation.title")}</Heading>
            <Paragraph>
                {requestedOn
                    ? t("confirmation.createdLate", { day: requestedOn })
                    : t("confirmation.created")}
            </Paragraph>
            <Paragraph>{t("confirmation.ifYou")}</Paragraph>
            <ActionButton href={link}>{t("confirmation.button")}</ActionButton>
            <Note>{t("confirmation.until")}</Note>
            <Paragraph>{t("confirmation.notYou")}</Paragraph>
        </Layout>
    );
}
