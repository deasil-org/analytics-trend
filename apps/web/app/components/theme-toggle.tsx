import { Button, Menu, MenuItem } from "deasil-components";
import { Icon } from "deasil-components/icons";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useT, type MessageKey } from "../i18n/react.tsx";
import { readStoredTheme, storeTheme, type Theme } from "../lib/theme.ts";

const OPTIONS: { value: Theme; label: MessageKey<"common"> }[] = [
    { value: "light", label: "themeLight" },
    { value: "dark", label: "themeDark" },
    { value: "system", label: "themeSystem" },
];

// The colour theme control. In a header it is a moon in the light theme and a
// sun in the dark one, as the screens draw it; in the
// dashboard's own menu it is the word "Theme", which reads better in a list.
// Both open the same three choices, the library's Menu with one chosen:
// System has to stay, so the icon opens a choice rather than flipping between
// two.
export function ThemeToggle({ variant = "text" }: { variant?: "text" | "icon" }) {
    const t = useT("common");
    // Server-rendered markup cannot know the stored choice, so start at the
    // default and correct after mount. The pre-paint script has already applied
    // the real theme to the document by then, so nothing flashes — only this
    // control's own chosen entry catches up.
    const [theme, setTheme] = useState<Theme>("system");
    useEffect(() => {
        setTheme(readStoredTheme());
    }, []);

    return (
        <div className={variant === "icon" ? "theme-menu theme-menu-icon" : "theme-menu"}>
            <Menu
                label={t("colourTheme")}
                selectionMode="single"
                selectedKeys={[theme]}
                onAction={(key) => {
                    const next = String(key) as Theme;
                    storeTheme(next);
                    setTheme(next);
                }}
                trigger={
                    variant === "icon" ? (
                        <Button variant="plain" size="sm" aria-label={t("colourTheme")}>
                            {/* Both are drawn, and the stylesheet shows the one for the
                  theme in use, so the server's markup is right before any
                  script. */}
                            <Icon icon={Moon} size="md" className="theme-icon theme-icon-moon" />
                            <Icon icon={Sun} size="md" className="theme-icon theme-icon-sun" />
                        </Button>
                    ) : (
                        <Button variant="outlined" size="sm">
                            {t("theme")}
                        </Button>
                    )
                }
            >
                {OPTIONS.map((option) => (
                    <MenuItem key={option.value} id={option.value} label={t(option.label)} />
                ))}
            </Menu>
        </div>
    );
}
