import { Button } from "deasil-components";
import { useState } from "react";
import { useT } from "../i18n/react.tsx";

// Copies a value and says so. The confirmation is announced through a live
// region, so a screen-reader user hears that it worked instead of guessing.
// onCopied runs only once the value is on the clipboard, so a refused copy is
// never counted as one.
export function CopyButton({
    value,
    label,
    onCopied,
}: {
    value: string;
    label: string;
    onCopied?: () => void;
}) {
    const t = useT("common");
    const [copied, setCopied] = useState(false);

    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            onCopied?.();
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard access can be refused (an insecure context, a permissions
            // policy). The value is on screen and selectable, so nothing is lost.
        }
    }

    return (
        <span className="copy">
            <Button variant="outlined" size="sm" onPress={copy}>
                {copied ? t("copied") : label}
            </Button>
            <span className="visually-hidden" aria-live="polite">
                {copied ? t("copiedToClipboard") : ""}
            </span>
        </span>
    );
}
