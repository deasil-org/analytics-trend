import { useEffect, useState } from "react";
import { useT } from "../i18n/react.tsx";

// The contact address: three
// images drawn from text by scripts/contact-images.mjs, inside a span rather
// than a link or a button, so a bot reading the HTML finds no address and no
// mailto. The address is put together in the browser only when someone asks
// for it. For keyboard and screen-reader users the span acts as a button, and
// its spoken name is set after the page loads, never in the HTML.

const PARTS = ["info", "analyticstrend", "com"] as const;
const address = () => `${PARTS[0]}@${PARTS[1]}.${PARTS[2]}`;
const openMail = (target: string) => {
    window.location.href = target;
};

export function ContactEmail({ open = openMail }: { open?: (target: string) => void }) {
    const t = useT("common");
    const [label, setLabel] = useState(t("emailUs"));
    useEffect(
        () => setLabel(t("emailAddress", { user: PARTS[0], domain: `${PARTS[1]}.${PARTS[2]}` })),
        [t],
    );
    const send = () => open(`${"mail"}to:${address()}`);
    return (
        <span
            className="contact-email"
            role="button"
            tabIndex={0}
            aria-label={label}
            onClick={send}
            onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    send();
                }
            }}
        >
            <img src="/contact/info.png" alt="" width={29} height={22} />
            <img src="/contact/at.png" alt="" width={15} height={22} />
            <img src="/contact/domain.png" alt="" width={147} height={22} />
        </span>
    );
}
