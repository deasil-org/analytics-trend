import type { ReactElement, ReactNode } from "react";
import type { Locale } from "../../i18n/locale.ts";
import { Heading, Layout, SentBy } from "./parts.tsx";

/** How a plug-in frames its email in the core's design: the title as a heading, the footer the account's own notices carry. */
export type MailLayout = (props: {
    locale: Locale;
    title: string;
    preview: string;
    children: ReactNode;
}) => ReactElement;

export const PluginLayout: MailLayout = ({ locale, title, preview, children }) => (
    <Layout locale={locale} title={title} preview={preview} footer={<SentBy />}>
        <Heading>{title}</Heading>
        {children}
    </Layout>
);
