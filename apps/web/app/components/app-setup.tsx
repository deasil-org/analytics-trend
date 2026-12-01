import { CodePanel, Link } from "deasil-components";
import { useSite } from "../lib/site.tsx";
import { useT } from "../i18n/react.tsx";
import { APP_LANGUAGES, EXAMPLES_URL } from "../lib/app-snippets.ts";
import { useTrackEvent } from "../lib/page-views.ts";

// An App project's request in six languages, as the
// library's CodePanel: a tab for each language, its code to copy, and the
// link to its full example under it. Every language's code is kept in the
// page, hidden but for the chosen one's, so it is there without the page's
// script and for a search of the page.
export function AppSetup({ writeKey }: { writeKey: string }) {
    const tp = useT("projects");
    const track = useTrackEvent();
    // A self-hosted copy's own collector, or ours.
    const endpoint = useSite().address;
    return (
        <div className="app-setup">
            <CodePanel
                label={tp("codeLanguage")}
                tabs={APP_LANGUAGES.map((language) => ({
                    id: language.id,
                    label: language.label,
                    code: language.snippet(writeKey, endpoint),
                    copyLabel: tp("copyCode"),
                    caption: tp.rich(
                        "fullExample",
                        { language: language.label === "JavaScript" ? "Node" : language.label },
                        {
                            link: (chunks) => (
                                <Link href={`${EXAMPLES_URL}/${language.example}`}>{chunks}</Link>
                            ),
                        },
                    ),
                }))}
                keepAllTabs
                onCopied={() => track("install_code_copied", { kind: "app", what: "code" })}
            />
        </div>
    );
}
