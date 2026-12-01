// Checks a page served by the production build against its Content Security
// Policy:
//
//   node scripts/check-csp.mjs http://localhost:3000/ [more urls…]
//
// It fails unless the page sends the header, every executable inline or
// external script carries that header's nonce, and no stylesheet, script,
// image, video or audio source points at another origin.
const urls = process.argv.slice(2);
if (urls.length === 0) {
    console.error("Usage: node scripts/check-csp.mjs <url> [url…]");
    process.exit(2);
}

let failed = false;
const fail = (url, message) => {
    failed = true;
    console.error(`✗ ${url}: ${message}`);
};

for (const url of urls) {
    const response = await fetch(url, { redirect: "manual" });
    const policy = response.headers.get("content-security-policy");
    const html = await response.text();
    if (!policy) {
        fail(url, `no Content-Security-Policy header (status ${response.status})`);
        continue;
    }

    const nonce = /'nonce-([^']+)'/.exec(policy)?.[1];
    if (!nonce) fail(url, "the policy names no nonce");

    const origin = new URL(url).origin;
    const foreign = (value) => {
        try {
            return new URL(value, url).origin !== origin;
        } catch {
            return true;
        }
    };

    let scripts = 0;
    for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
        if (/type="application\/ld\+json"/.test(tag)) continue;
        scripts += 1;
        if (!tag.includes(`nonce="${nonce}"`)) fail(url, `a script without the nonce: ${tag}`);
        const src = /\bsrc="([^"]+)"/.exec(tag)?.[1];
        if (src && foreign(src)) fail(url, `a script from another origin: ${src}`);
    }

    for (const [tag] of html.matchAll(
        /<link\b[^>]*rel="(?:stylesheet|preload|modulepreload)"[^>]*>/g,
    )) {
        const href = /\bhref="([^"]+)"/.exec(tag)?.[1];
        if (href && foreign(href))
            fail(url, `a stylesheet or preload from another origin: ${href}`);
        // A font inlined as a data: URL is refused by font-src 'self', which a
        // browser reports on every page load even when it never needs the face.
        if (href && /rel="stylesheet"/.test(tag) && !foreign(href)) {
            const css = await (await fetch(new URL(href, url))).text();
            const inlined = [...css.matchAll(/@font-face\s*\{[^}]*url\(\s*["']?data:/g)].length;
            if (inlined > 0)
                fail(
                    url,
                    `${inlined} @font-face rules in ${href} inline their font as data:, which font-src 'self' refuses`,
                );
        }
    }

    for (const [tag, source] of html.matchAll(
        /<(?:img|video|audio|source)\b[^>]*\bsrc="([^"]+)"[^>]*>/g,
    )) {
        if (!source.startsWith("data:") && foreign(source))
            fail(url, `media from another origin: ${tag}`);
    }

    if (/<style\b/.test(html))
        fail(url, "an inline <style> element, which style-src 'self' blocks");

    if (!failed)
        console.log(
            `✓ ${url}: header present, ${scripts} scripts carry the nonce, nothing from another origin`,
        );
}

// exitCode rather than exit(): Node on Windows can abort while fetch's sockets close.
process.exitCode = failed ? 1 : 0;
