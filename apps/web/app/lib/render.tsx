import { render, type RenderResult } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { Locale } from "../i18n/locales.ts";
import type { LanguageSource } from "../i18n/page-locale.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { MessagesProvider } from "../i18n/react.tsx";

/**
 * The element with every namespace in one language, since a page rendered in a
 * test has no loader to send it the ones it needs. For tests that render to a
 * string; renderRoute does this itself.
 */
export function withMessages(
    element: React.ReactElement,
    locale: Locale = "en",
    source: LanguageSource = "url",
): React.ReactElement {
    return (
        <MessagesProvider locale={locale} messages={allMessages(locale)} source={source}>
            {/* As root.tsx does, so React Aria's words and the component library's are in the page's language too. */}
            <I18nProvider locale={locale}>{element}</I18nProvider>
        </MessagesProvider>
    );
}

// React Router's Form and Link read from a data-router context, so rendering a
// component that uses them bare throws. Wrapping in a memory router is the
// smallest way to give them a real one — the alternative is contorting the
// components to work without a router purely so a test can mount them.
export function renderRoute(
    element: React.ReactElement,
    {
        locale = "en",
        path = "/",
        source = "url",
    }: { locale?: Locale; path?: string; source?: LanguageSource } = {},
): RenderResult {
    const router = createMemoryRouter(
        [{ path: "*", element: withMessages(element, locale, source) }],
        { initialEntries: [path] },
    );
    return render(<RouterProvider router={router} />);
}

/**
 * A component in a route, and how many sends reached its action. The action
 * never finishes, a send still on its way, unless `answers` is given: then it
 * answers that at once, as a refused code does.
 */
export function renderSending(
    element: React.ReactElement,
    { path = "/", answers }: { path?: string; answers?: unknown } = {},
): { sends: () => number } {
    let sends = 0;
    const router = createMemoryRouter(
        [
            {
                path: "*",
                element: withMessages(element),
                action: () => {
                    sends += 1;
                    return answers === undefined ? new Promise(() => {}) : answers;
                },
            },
        ],
        { initialEntries: [path] },
    );
    render(<RouterProvider router={router} />);
    return { sends: () => sends };
}

/** What a route's meta() is given, for a test: the root's language and every namespace in it. */
export function metaMatches(locale: Locale = "en") {
    return [{ loaderData: { locale, source: "url", messages: allMessages(locale) } }];
}

/**
 * A component in a route whose action records every form it is sent, as the
 * real action would read it. The action answers nothing, so the page stays as
 * drawn.
 */
export function renderRecording(
    element: React.ReactElement,
    { path = "/" }: { path?: string } = {},
): Record<string, string>[] {
    const sent: Record<string, string>[] = [];
    const router = createMemoryRouter(
        [
            {
                path: "*",
                element: withMessages(element),
                action: async ({ request }) => {
                    sent.push(
                        Object.fromEntries(
                            [...(await request.formData())].map(([key, value]) => [
                                key,
                                String(value),
                            ]),
                        ),
                    );
                    return null;
                },
            },
        ],
        { initialEntries: [path] },
    );
    render(<RouterProvider router={router} />);
    return sent;
}
