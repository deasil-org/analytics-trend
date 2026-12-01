import { createElement } from "react";
import type { DomainRequest } from "../admin/domain-review.ts";
import { DomainRequestEmail } from "./emails/domain-request.tsx";
import type { Mail } from "./send.ts";

// The one email to the operator rather than a customer: in English, which the
// operator's pages are.

function members(count: number, atDomain: number, domain: string): string {
    return count === 1
        ? `${atDomain} of 1 member already has an address at ${domain}.`
        : `${atDomain} of ${count} members already have an address at ${domain}.`;
}

export function domainRequestedMail(input: {
    to: string;
    request: DomainRequest;
    adminUrl: string;
}): Mail {
    const { request } = input;
    return {
        to: input.to,
        kind: "domain-request",
        locale: "en",
        subject: `Domain approval requested: ${request.domain}`,
        email: createElement(DomainRequestEmail, {
            requestedBy: request.requestedByEmail ?? "An admin",
            domain: request.domain,
            accountName: request.accountName,
            membersLine: members(request.members, request.membersAtDomain, request.domain),
            adminUrl: input.adminUrl,
        }),
        text: [
            `${request.requestedByEmail ?? "An admin"} asked to verify ${request.domain} for ${request.accountName}.`,
            "",
            members(request.members, request.membersAtDomain, request.domain),
            "",
            "Review it on the operator screen:",
            "",
            input.adminUrl,
            "",
        ].join("\n"),
    };
}
