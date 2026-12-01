import { DomainRequestEmail } from "../domain-request.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <DomainRequestEmail
            requestedBy="founder@acme.com"
            domain="acme.com"
            accountName="Acme"
            membersLine="2 of 3 members already have an address at acme.com."
            adminUrl="https://analyticstrend.com/admin/domains"
        />
    );
}
