import type { Decorator, Preview } from "@storybook/react";
import { I18nProvider } from "react-aria-components";
import { createMemoryRouter, RouterProvider } from "react-router";
import { LOCALES, LOCALE_NAMES, type Locale } from "../app/i18n/locales.ts";
import { allMessages } from "../app/i18n/messages.server.ts";
import { MessagesProvider } from "../app/i18n/react.tsx";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "../app/styles/font-fallbacks.css";
// As app/root.tsx loads them: the component library's structure and theme, then ours.
import "deasil-components/base.css";
import "deasil-components/themes/analyticstrend.css";
import "../app/styles/base.css";
import "../app/styles/library.css";
import "../app/styles/app.css";
import "./preview.css";

// The theme a story is drawn in, from the toolbar. Light and dark set
// data-theme on the document as the app's theme toggle does, so tokens.css
// answers exactly as it does in the product. "Side by side" draws the story
// twice, in a light pane and a dark pane, each carrying its own data-theme:
// tokens.css applies the themes on any element marked with one. Overlays
// (popovers, menus, dialogs) open in a layer on the document, which stays
// light, so open those in the light or dark view to see them in a theme.
const withTheme: Decorator = (Story, context) => {
    const theme = context.globals.theme as string | undefined;
    if (typeof document !== "undefined") {
        if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
        else if (theme === "side-by-side") document.documentElement.dataset.theme = "light";
        else delete document.documentElement.dataset.theme;
    }
    if (theme !== "side-by-side") return <Story />;
    return (
        <div className="sb-side-by-side">
            {(["light", "dark"] as const).map((each) => (
                <div key={each} className="sb-theme-pane" data-theme={each}>
                    <p className="sb-theme-name">
                        {each === "light" ? "Light · Signal violet" : "Dark · Graphite"}
                    </p>
                    <Story />
                </div>
            ))}
        </div>
    );
};

// Links and forms read a data router from context, as they do in the app;
// app/lib/render.tsx does the same for the tests.
const withRouter: Decorator = (Story) => {
    const router = createMemoryRouter([{ path: "*", element: <Story /> }], {
        initialEntries: ["/"],
    });
    return <RouterProvider router={router} />;
};

// Every story in the language chosen from the toolbar, with every namespace,
// as app/lib/render.tsx gives the tests: a story has no loader to send it the
// ones it needs.
const withMessages: Decorator = (Story, context) => {
    const locale = (context.globals.locale as Locale | undefined) ?? "en";
    return (
        <MessagesProvider locale={locale} messages={allMessages(locale)}>
            {/* As the app's root does, so React Aria's words and the component library's follow the language too. */}
            <I18nProvider locale={locale}>
                <Story />
            </I18nProvider>
        </MessagesProvider>
    );
};

export const decorators = [withTheme, withMessages, withRouter];

export const globalTypes: Preview["globalTypes"] = {
    theme: {
        description: "Colour theme",
        toolbar: {
            title: "Theme",
            icon: "mirror",
            items: [
                { value: "light", title: "Light (Signal violet)" },
                { value: "dark", title: "Dark (Graphite)" },
                { value: "side-by-side", title: "Side by side" },
            ],
            dynamicTitle: true,
        },
    },
    locale: {
        description: "Language",
        toolbar: {
            title: "Language",
            icon: "globe",
            items: LOCALES.map((locale) => ({ value: locale, title: LOCALE_NAMES[locale] })),
            dynamicTitle: true,
        },
    },
};

export const initialGlobals = { theme: "light", locale: "en" };

export const parameters: Preview["parameters"] = {
    layout: "padded",
    a11y: { test: "error" },
};

const preview: Preview = { decorators, globalTypes, initialGlobals, parameters };
export default preview;
