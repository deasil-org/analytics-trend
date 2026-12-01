import { ResetEmail } from "../reset.tsx";
import { InEveryLanguage } from "./languages.tsx";

// Sample data for `pnpm --filter api email:preview`.
export default function Preview() {
    return (
        <InEveryLanguage
            email={(locale) => (
                <ResetEmail
                    locale={locale}
                    link="https://analyticstrend.com/reset-password/sample"
                    within="hour"
                />
            )}
        />
    );
}
