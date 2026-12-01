import { useEffect, useRef } from "react";

// The browser's own zone as an account's first one. Filled in once the page
// is running, which is before anyone can reasonably submit; a form sent
// without JavaScript leaves it empty, and the API starts the account on UTC.
export function BrowserTimeZone() {
    const field = useRef<HTMLInputElement>(null);
    useEffect(() => {
        try {
            if (field.current)
                field.current.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
        } catch {
            // An old browser without Intl time zones: UTC it is.
        }
    }, []);
    return <input ref={field} type="hidden" name="timeZone" defaultValue="" />;
}
