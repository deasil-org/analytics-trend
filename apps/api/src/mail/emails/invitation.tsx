import type { Role } from "../../accounts/access.ts";
import { translator, type Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Note, Paragraph, SentBy } from "./parts.tsx";

const PREVIEW = {
    read: "invitation.previewRead",
    write: "invitation.previewWrite",
    admin: "invitation.previewAdmin",
} as const;
export const INVITATION_LEAD = {
    read: "invitation.leadRead",
    write: "invitation.leadWrite",
    admin: "invitation.leadAdmin",
} as const;

// locale: the inviter's, who wrote it.
export function InvitationEmail(props: {
    locale: Locale;
    accountName: string;
    email: string;
    invitedByEmail: string;
    role: Role;
    link: string;
}) {
    const t = translator(props.locale, "mail");
    const title = t("invitation.title", { account: props.accountName });
    return (
        <Layout
            locale={props.locale}
            title={title}
            preview={t(PREVIEW[props.role], { inviter: props.invitedByEmail })}
            footer={<SentBy />}
        >
            <Heading>{title}</Heading>
            <Paragraph>
                {t(INVITATION_LEAD[props.role], {
                    inviter: props.invitedByEmail,
                    account: props.accountName,
                })}
            </Paragraph>
            <Paragraph>{t("invitation.within")}</Paragraph>
            <ActionButton href={props.link}>{t("invitation.button")}</ActionButton>
            <Note>{t("invitation.once", { email: props.email })}</Note>
            <Paragraph>{t("invitation.notExpecting")}</Paragraph>
        </Layout>
    );
}
