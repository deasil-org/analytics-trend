import { ActionButton, Heading, Layout, Paragraph, SentBy } from "./parts.tsx";

// To operators: an account asks for its domain to be verified.
export function DomainRequestEmail(props: {
    requestedBy: string;
    domain: string;
    accountName: string;
    membersLine: string;
    adminUrl: string;
}) {
    return (
        <Layout
            locale="en"
            title="Domain approval requested"
            preview={`${props.domain} for ${props.accountName}`}
            footer={<SentBy />}
        >
            <Heading>Domain approval requested</Heading>
            <Paragraph>{`${props.requestedBy} asked to verify ${props.domain} for ${props.accountName}.`}</Paragraph>
            <Paragraph>{props.membersLine}</Paragraph>
            <ActionButton href={props.adminUrl}>Review the request</ActionButton>
        </Layout>
    );
}
