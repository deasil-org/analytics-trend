// Fetches the two referrer datasets the collector reads: Matomo's referrer
// spam blocklist, and the Snowplow referer-parser source mapping.
//
// Not committed to the repository, for the reason fetch-geoip.mjs gives about
// the country database: these are third-party lists republished on somebody
// else's schedule, and a periodic data commit is noise in every diff and clone
// forever. The Docker build runs this, and so does anyone working locally who
// wants sources resolved to names rather than bare hostnames.
//
//   node scripts/fetch-referrers.mjs
//
// A checkout without them still works. The collector reports raw hostnames and
// filters no spam — see the degradation note in src/collect/datasets.ts.
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dataDir = process.env.REFERRER_DATA_DIR ?? join(root, "data");

const SPAM_URL =
    "https://raw.githubusercontent.com/matomo-org/referrer-spam-blacklist/master/spammers.txt";
const SOURCES_URL =
    "https://raw.githubusercontent.com/snowplow-referer-parser/referer-parser/master/resources/referers.yml";

// referers.yml groups hosts under a medium and then a source name. Our channel
// vocabulary is fixed and smaller than its mediums, so they are mapped here,
// once, rather than at read time on every request.
const MEDIUM_CHANNELS = {
    search: "Organic Search",
    social: "Social",
    email: "Email",
    paid: "Paid Search",
    unknown: "Referral",
};

async function fetchText(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response.text();
}

// A deliberately small reader rather than a YAML dependency. referers.yml is
// three levels of plain mappings and a `domains:` list, and this collector's
// data tooling stays dependency-free like the rest of it.
function parseReferers(yaml) {
    const sources = {};
    let channel = MEDIUM_CHANNELS.unknown;
    let name = null;
    let inDomains = false;

    for (const raw of yaml.split("\n")) {
        if (raw.trim() === "" || raw.trimStart().startsWith("#")) continue;
        const indent = raw.length - raw.trimStart().length;
        const line = raw.trim();

        if (indent === 0) {
            channel = MEDIUM_CHANNELS[line.replace(/:$/, "")] ?? MEDIUM_CHANNELS.unknown;
            name = null;
            inDomains = false;
        } else if (indent === 2) {
            name = line.replace(/:$/, "");
            inDomains = false;
        } else if (line === "domains:") {
            inDomains = true;
        } else if (inDomains && line.startsWith("- ") && name) {
            // Trailing comments are common in this file ("- com.facebook.katana #
            // facebook for android app") and would otherwise become part of the key,
            // producing entries that can never match a hostname.
            const host = line.slice(2).split("#")[0].trim().toLowerCase();
            // Hosts are keyed lower-case; the collector lower-cases before lookup.
            if (host) sources[host] = { name, channel };
        }
    }

    return sources;
}

// Written under a temporary name and renamed into place, so a run that fails
// partway never leaves the collector reading half a dataset.
async function writeJson(filename, value) {
    const target = join(dataDir, filename);
    const temporary = `${target}.tmp`;
    await writeFile(temporary, JSON.stringify(value), "utf8");
    await rename(temporary, target);
}

await mkdir(dataDir, { recursive: true });

const [spamText, sourcesYaml] = await Promise.all([fetchText(SPAM_URL), fetchText(SOURCES_URL)]);

const spam = spamText
    .split("\n")
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
const sources = parseReferers(sourcesYaml);

if (spam.length === 0 || Object.keys(sources).length === 0) {
    // An upstream that starts answering 200 with an empty body, or changes its
    // format, would otherwise silently install empty datasets over good ones.
    throw new Error(
        `Refusing to write empty datasets: ${spam.length} spam hosts, ` +
            `${Object.keys(sources).length} source hosts`,
    );
}

await writeJson("referrer-spam.json", spam);
await writeJson("referrer-sources.json", sources);

// No try/catch anywhere above, deliberately: an unhandled rejection exits
// non-zero, which is what makes a failed fetch fail the Docker build loudly
// rather than baking an image with no datasets in it.
console.log(`[referrers] ${spam.length} spam hosts, ${Object.keys(sources).length} source hosts`);
