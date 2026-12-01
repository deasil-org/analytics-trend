import { InvitationEmail } from "../invitation.tsx";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) => (
                <InvitationEmail
                    locale={locale}
                    accountName="Acme"
                    email="sam@acme.com"
                    invitedByEmail="founder@acme.com"
                    role="write"
                    link="https://analyticstrend.com/invitations/sample"
                />
            )}
        />
    );
}
