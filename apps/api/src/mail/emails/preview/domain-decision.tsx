import { DomainDecisionEmail } from "../domain-decision.tsx";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) => (
                <DomainDecisionEmail
                    locale={locale}
                    accountName="Acme"
                    domain="acme.com"
                    decision={{ approved: false, reason: "Nobody at acme.com is a member yet." }}
                    domainsUrl="https://analyticstrend.com/account/domains"
                />
            )}
        />
    );
}
