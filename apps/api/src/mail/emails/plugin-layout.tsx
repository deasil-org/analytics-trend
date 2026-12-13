import type { ReactElement, ReactNode } from "react";
import type { Locale } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, Paragraph, SentBy } from "./parts.tsx";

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

/**
 * The core’s parts for a plug-in’s email body, inside its layout: a paragraph,
 * and the one button, with its link written out for a mail app that strips
 * buttons.
 */
export type MailParts = {
    Paragraph: (props: { children: ReactNode }) => ReactElement;
    ActionButton: (props: { href: string; children: ReactNode }) => ReactElement;
};

export const PluginParts: MailParts = { Paragraph, ActionButton };
