import type { ReactElement } from "react";
import { LOCALES, type Locale } from "../../../i18n/locale.ts";

// Each email in every language it is sent in, one
// after another under its language's own name, for
// `pnpm --filter api email:preview`.
const NAMES: Record<Locale, string> = {
    en: "English",
    fr: "Français",
    es: "Español",
    pt: "Português",
    de: "Deutsch",
};

export function InEveryLanguage({ email }: { email: (locale: Locale) => ReactElement }) {
    return (
        <>
            {LOCALES.map((locale) => (
                <section key={locale}>
                    <h2 style={{ fontFamily: "sans-serif", margin: "24px 12px 0" }}>
                        {NAMES[locale]}
                    </h2>
                    {email(locale)}
                </section>
            ))}
        </>
    );
}
