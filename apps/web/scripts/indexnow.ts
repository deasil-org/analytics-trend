// Tells Bing and the other IndexNow engines that every page in both sitemaps
// may have changed, so they recrawl now. Run after a deploy:
//
//   pnpm --filter web indexnow
//
// It reads the live sitemaps, so it submits what is deployed, not what is
// checked out. One request; IndexNow takes up to 10,000 addresses in it.
import { indexNowBody, INDEXNOW_KEY, locsOf } from "../app/lib/indexnow.ts";
import { SITE_URL } from "../app/lib/seo.ts";

const key = await fetch(`${SITE_URL}/${INDEXNOW_KEY}.txt`);
if (!key.ok || (await key.text()).trim() !== INDEXNOW_KEY) {
    throw new Error(`The key file is not live at ${SITE_URL}/${INDEXNOW_KEY}.txt: deploy first.`);
}

const urls: string[] = [];
for (const sitemap of [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/docs/sitemap.xml`]) {
    const response = await fetch(sitemap);
    if (!response.ok) throw new Error(`${sitemap} answered ${response.status}`);
    urls.push(...locsOf(await response.text()));
}

const body = indexNowBody(urls);
const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
});
// 200 and 202 both mean accepted; anything else says why in its status.
console.log(`IndexNow answered ${response.status} for ${body.urlList.length} addresses.`);
if (response.status !== 200 && response.status !== 202) process.exitCode = 1;
