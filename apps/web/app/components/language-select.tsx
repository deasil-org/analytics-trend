import { Button, Focusable, Menu, MenuItem, MenuTrigger, Popover } from "react-aria-components";
import { useFetcher, useLocation } from "react-router";
import { storeLanguage } from "../i18n/landing.ts";
import { LOCALES, LOCALE_NAMES, isLocale, localizePath, splitLocale } from "../i18n/locales.ts";
import { hasAlternates, isDemoPath } from "../i18n/public-routes.ts";
import { useLanguageSource, useLocale, useT } from "../i18n/react.tsx";
import { Tooltip } from "deasil-components";
import { Icon } from "deasil-components/icons";
import { Check, ChevronDown, Globe } from "lucide-react";
import "./popover.css";
import "./language-select.css";

type Placement = "header" | "sidebar" | "footer";

/**
 * Built on React Aria's menu directly rather than the component library's:
 * each language's name is marked with its own language, which the library's
 * MenuItem does not yet take.
 *
 * The language in use, in the marketing header and footer, the docs header and
 * the dashboard's sidebar foot. Every choice is
 * remembered in the browser, and goes to the signed-in login too, the one
 * setting that wins:
 *
 * - On a page every language has, and on the demo, it opens the same page in
 *   each, and tells /language, which changes the login's if there is one.
 * - On the dashboard, whose addresses carry no language, it changes the
 *   login's, and the page reloads in it.
 * - Elsewhere (the operator's pages) it is visibly disabled and opens nothing;
 *   it stays focusable (aria-disabled rather than disabled) so the tooltip
 *   saying why can be reached by keyboard too.
 */
export function LanguageSelect({ placement = "header" }: { placement?: Placement }) {
    const t = useT("common");
    const locale = useLocale();
    const source = useLanguageSource();
    const fetcher = useFetcher();
    const { pathname, search, hash } = useLocation();
    const { path } = splitLocale(pathname);
    const addressed = source === "url" && (hasAlternates(path) || isDemoPath(path));
    const label = t("language", { name: LOCALE_NAMES[locale] });
    const badge = (
        <>
            <Icon icon={Globe} size="sm" />
            <span>{locale.toUpperCase()}</span>
            <Icon icon={ChevronDown} size="sm" className="ui-language-chevron" />
        </>
    );

    if (!addressed && source !== "login") {
        return (
            <Tooltip content={t("moreLanguagesSoon")}>
                <Focusable>
                    <button
                        type="button"
                        className="ui-language"
                        data-placement={placement}
                        aria-disabled="true"
                        aria-label={label}
                    >
                        {badge}
                    </button>
                </Focusable>
            </Tooltip>
        );
    }

    return (
        <MenuTrigger>
            <Button
                className="ui-language"
                data-placement={placement}
                data-enabled=""
                aria-label={label}
            >
                {badge}
            </Button>
            <Popover
                className="ui-popover"
                placement={placement === "footer" ? "top start" : "bottom end"}
            >
                <Menu
                    className="ui-menu"
                    onAction={(key) => {
                        const chosen = String(key);
                        if (!isLocale(chosen)) return;
                        storeLanguage(chosen);
                        if (!addressed) {
                            fetcher.submit(
                                { locale: chosen },
                                { method: "post", action: "/language" },
                            );
                            return;
                        }
                        // The link goes where it goes; this only brings a signed-in
                        // login along, and outlives the page it was sent from.
                        fetch("/language", {
                            method: "POST",
                            keepalive: true,
                            body: new URLSearchParams({ locale: chosen }),
                        }).catch(() => {});
                    }}
                >
                    {LOCALES.map((each) => (
                        <MenuItem
                            key={each}
                            id={each}
                            href={addressed ? localizePath(path + search + hash, each) : undefined}
                            textValue={LOCALE_NAMES[each]}
                            className="ui-menu-item ui-language-item"
                        >
                            <span lang={each}>{LOCALE_NAMES[each]}</span>
                            {each === locale ? (
                                <span className="ui-language-current" data-current="">
                                    <Icon icon={Check} size="sm" />
                                </span>
                            ) : null}
                        </MenuItem>
                    ))}
                </Menu>
            </Popover>
        </MenuTrigger>
    );
}
