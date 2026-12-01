import { isHosted } from "../edition.ts";
import type { Locale } from "../i18n/locale.ts";
import { DOCS_SECTIONS } from "./docs-index.generated.ts";

// search_docs: a plain search over the index of the guides and
// reference, which scripts/docs-index.ts builds from the docs.

type Section = (typeof DOCS_SECTIONS)[number];

const ANSWERS = 5;
const TEXT_LIMIT = 1_500;
const OCCURRENCE_CAP = 5;
// A term in the title of a page is a page about it: its own section, the one
// under the title, counts that again, so a question phrased with a verb the
// page never uses ("enviar evento", "Ereignis senden") still reaches it.
const OWN_SECTION_BONUS = 3;

// Where the docs are: this server on analyticstrend.com, which serves them;
// analyticstrend.com for a self-hosted copy, which does not (edition.ts).
export function docsOrigin(appUrl: string, env: NodeJS.ProcessEnv = process.env): string {
    return isHosted(env) ? appUrl : "https://analyticstrend.com";
}

/** The section's page on the website, at the heading it starts with. */
export function docsLink(
    appUrl: string,
    section: Pick<Section, "locale" | "page" | "anchor">,
): string {
    return `${appUrl}/docs/${section.locale === "en" ? "" : `${section.locale}/`}${section.page.replace(/\.md$/, "")}#${section.anchor}`;
}

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function occurrences(haystack: string, term: string): number {
    let count = 0;
    for (let at = haystack.indexOf(term); at >= 0; at = haystack.indexOf(term, at + term.length))
        count++;
    return count;
}

// Folded once, as the index is fixed for the life of the process.
const FOLDED = DOCS_SECTIONS.map((section) => ({
    section,
    heading: fold(section.heading),
    title: fold(section.title),
    text: fold(section.text),
}));

function best(query: string, locale: Locale) {
    const terms = fold(query)
        .split(/[^\p{L}\p{N}]+/u)
        .filter((term) => term.length >= 2);
    return FOLDED.filter((entry) => entry.section.locale === locale)
        .map((entry) => {
            let score = 0;
            const own = entry.section.heading === entry.section.title;
            for (const term of terms) {
                score +=
                    (entry.heading.includes(term) ? 3 : 0) +
                    (entry.title.includes(term) ? 2 + (own ? OWN_SECTION_BONUS : 0) : 0) +
                    Math.min(occurrences(entry.text, term), OCCURRENCE_CAP);
            }
            return { section: entry.section, score, length: entry.section.text.length };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.length - b.length)
        .slice(0, ANSWERS)
        .map((entry) => entry.section);
}

/** The best sections for a query in a language, filled out from English when that language gives fewer than 5. */
export function searchDocs(
    query: string,
    locale: Locale,
    appUrl: string,
): { title: string; heading: string; link: string; text: string }[] {
    const found = best(query, locale);
    if (found.length < ANSWERS && locale !== "en")
        found.push(...best(query, "en").slice(0, ANSWERS - found.length));
    return found.map((section) => ({
        title: section.title,
        heading: section.heading,
        link: docsLink(docsOrigin(appUrl), section),
        text: section.text.slice(0, TEXT_LIMIT),
    }));
}
