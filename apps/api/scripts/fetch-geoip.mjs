// Downloads the DB-IP IP-to-City Lite database, which resolves a request's
// IP address to a country and a region before that address is discarded. It is
// the city database only because that is DB-IP's one free file with regions.
//
// Not committed to the repository: it is a 60 MB download that unpacks to
// 121 MB, republished every month, and a monthly binary commit is noise in
// every diff and clone forever. The Docker build runs this, and so does anyone
// working locally who wants location data.
//
//   node scripts/fetch-geoip.mjs
//
// DB-IP publishes it under Creative Commons Attribution 4.0, which asks for a
// credit link back to db-ip.com wherever the data is used. That link is in the
// web app's footer and the docs' footer — if this database is ever swapped for
// another source, those have to change with it.
import { createWriteStream } from "node:fs";
import { mkdir, rename, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { createGunzip } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const target = process.env.GEOIP_DB_PATH ?? join(root, "data", "dbip-city-lite.mmdb");

function monthName(date) {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// This month's file, or last month's. DB-IP publishes a new one at the start of
// each month, and for the first day or two of a month the new one can 404 while
// the previous one is still current.
function candidates(now = new Date()) {
    const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    return [monthName(now), monthName(previous)].map(
        (month) => `https://download.db-ip.com/free/dbip-city-lite-${month}.mmdb.gz`,
    );
}

async function download(url, destination) {
    const response = await fetch(url);
    if (!response.ok) return false;

    // Written to a temporary name and moved into place, so a failure partway
    // through never leaves a truncated database that loads and returns nonsense.
    const partial = `${destination}.partial`;
    await pipeline(response.body, createGunzip(), createWriteStream(partial));
    await rename(partial, destination);
    return true;
}

await mkdir(dirname(target), { recursive: true });

for (const url of candidates()) {
    process.stdout.write(`Fetching ${url}\n`);
    if (await download(url, target)) {
        const { size } = await stat(target);
        console.log(`Wrote ${target} (${(size / 1024 / 1024).toFixed(1)} MB)`);
        console.log("IP Geolocation by DB-IP (https://db-ip.com), CC BY 4.0.");
        process.exit(0);
    }
    console.warn("  not published yet, trying the previous month");
}

console.error(
    "Could not download the DB-IP city database. The collector runs without it; events are simply stored with no location.",
);
process.exit(1);
