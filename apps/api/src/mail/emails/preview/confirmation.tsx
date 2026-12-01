import { ConfirmationEmail } from "../confirmation.tsx";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) => (
                <ConfirmationEmail
                    locale={locale}
                    link="https://analyticstrend.com/confirm-email/sample"
                />
            )}
        />
    );
}
