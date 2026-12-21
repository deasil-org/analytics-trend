import { useT } from "../i18n/react.tsx";

// A field meant for bots, on every public form that sends something: signup,
// sign-in and the forgot-password form. It is out of sight, out of the tab
// order and hidden from screen readers, so a person never meets it; a form
// that arrives with it filled in was filled in by a script, and is turned away
// before it reaches the API.
const NAME = "leave_blank";

export function BotTrap() {
    const t = useT("auth");
    return (
        <div className="visually-hidden" aria-hidden="true">
            <label htmlFor={NAME}>{t("leaveBlank")}</label>
            <input id={NAME} name={NAME} tabIndex={-1} autoComplete="off" />
        </div>
    );
}

export function caughtBot(form: FormData): boolean {
    return String(form.get(NAME) ?? "") !== "";
}
