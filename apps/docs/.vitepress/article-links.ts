// The articles are a VitePress build of their own (deasil-org/analytics-trend-web),
// beside this one under /docs/ on analyticstrend.com. A guide's link to an
// article or the articles index is the other build's page: followed inside
// this build's router it would show this build's 404.
//
// So such a link is written as its full /docs/ address with target="_self".
// VitePress's router leaves a link with a target to the browser, which loads
// the page from the articles' build, and VitePress's own link handling leaves
// it as written, so the dead-link check does not look for it here.

const ARTICLE = /^\/((fr|es|pt|de)\/)?articles(\/|$)/;

// Only what the rule uses, so VitePress's own copy of markdown-it fits.
type LinkToken = {
    type: string;
    attrGet(name: string): string | null;
    attrSet(name: string, value: string): void;
};
type Markdown = {
    core: {
        ruler: {
            push(
                name: string,
                rule: (state: { tokens: { children: LinkToken[] | null }[] }) => void,
            ): void;
        };
    };
};

export function articleLinks(md: Markdown): void {
    md.core.ruler.push("article-links", (state) => {
        for (const block of state.tokens) {
            for (const token of block.children ?? []) {
                if (token.type !== "link_open") continue;
                const href = token.attrGet("href") ?? "";
                if (!ARTICLE.test(href)) continue;
                token.attrSet("href", `/docs${href}`);
                token.attrSet("target", "_self");
            }
        }
    });
}
