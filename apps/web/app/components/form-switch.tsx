import { Switch } from "deasil-components";
import { useSubmit } from "react-router";
import { useT } from "../i18n/react.tsx";
import "../styles/dashboard-pages.css";

/**
 * One switch for one setting, saved as soon as it is flipped: the library's
 * Switch, whose change posts the new state to the page's action. Its name is
 * the setting, which its panel's heading already shows, so the words beside it
 * are On or Off; what a press does is its description, for a screen reader.
 * Like every moved control, it needs the page's script.
 */
export function FormSwitch({
    intent,
    on,
    label,
    does,
}: {
    // The form's intent: which setting this is.
    intent: string;
    on: boolean;
    label: string;
    // What a press does, as words: "Turn off the weekly report".
    does: string;
}) {
    const tc = useT("common");
    const submit = useSubmit();
    return (
        <div className="switch-row">
            {/* The library's Switch names its own description and drops one passed
          in, so what a press does goes there, read but not shown. */}
            <Switch
                isSelected={on}
                description={<span className="visually-hidden">{does}</span>}
                onChange={(next) =>
                    void submit({ intent, value: String(next) }, { method: "post" })
                }
            >
                <span className="visually-hidden">{label}</span>
                <span aria-hidden="true">{on ? tc("switchOn") : tc("switchOff")}</span>
            </Switch>
        </div>
    );
}
