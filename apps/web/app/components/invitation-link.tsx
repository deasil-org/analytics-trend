import { CopyButton, Text } from "deasil-components";
import type { ReactNode } from "react";
import { useT } from "../i18n/react.tsx";
import "../styles/dashboard-pages.css";

// emailed: whether the API handed the link to a mail provider. False when
// mail is not set up, the send failed, or the day's limit was reached.
export type InvitationLinkData = { email: string; url: string; emailed: boolean };

/**
 * An invitation's link, the one time it is shown: only its hash is stored, so
 * this is the only moment the link exists anywhere. Renew issues a new one.
 * It is offered to copy even when it was emailed, for the invitation that
 * lands in spam. The children are where to go next. `titled` says what it is
 * in its own words, for a page whose heading does not already.
 */
export function InvitationLink({
    link,
    titled = false,
    children,
}: {
    link: InvitationLinkData;
    titled?: boolean;
    children?: ReactNode;
}) {
    const ta = useT("account");
    const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;
    return (
        <section role="status" aria-label={ta("invitationLink")} className="shown-once">
            {titled ? <Text weight="semibold">{ta("invitationLink")}</Text> : null}
            <div className="shown-once-value">
                <code>{link.url}</code>
                <CopyButton value={link.url} label={ta("copyLink")} variant="outlined" size="sm" />
            </div>
            <Text>
                {link.emailed
                    ? ta.rich("linkEmailed", { email: link.email }, { strong })
                    : ta.rich("linkToSend", { email: link.email }, { strong })}
            </Text>
            {children}
        </section>
    );
}
