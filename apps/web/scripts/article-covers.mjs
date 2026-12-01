// Renders each article's cover into apps/docs/public/covers: the card on the articles index and the image a shared link shows. The
// title comes from the article's own frontmatter, and each translated article
// gets its own cover from its own title, under covers/<locale>/, so a retitled article needs only a rerun:
//
//   pnpm --filter web article-covers
//
// Drawn like og.png (brand-images.mjs), in the light theme's colours, with a
// small drawing of the article's subject on the right. A development tool: it
// fetches its two TTF faces once into node_modules/.cache, as brand-images.mjs
// does, and nothing at runtime fetches anything.
import { Resvg } from "@resvg/resvg-js";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { coverPath } from "../../docs/.vitepress/article-cover.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const docs = join(root, "..", "docs");
const LOCALES = ["en", "fr", "es", "pt", "de"];
const articlesDir = (locale) =>
    locale === "en" ? join(docs, "articles") : join(docs, locale, "articles");
const cache = join(root, "node_modules", ".cache", "brand-images");

const FONTS = {
    "jakarta-700.ttf": "plus-jakarta-sans@latest/latin-700-normal.ttf",
    "jakarta-400.ttf": "plus-jakarta-sans@latest/latin-400-normal.ttf",
    "plex-mono-500.ttf": "ibm-plex-mono@latest/latin-500-normal.ttf",
};

// The light theme, from app/styles/tokens.ts.
const C = {
    surface: "#ffffff",
    raised: "#f8f6ff",
    text: "#1d1640",
    muted: "#6b6590",
    accent: "#6a4cff",
    soft: "#efebff",
    border: "#e7e2fb",
    strong: "#918bac",
};

async function fonts() {
    await mkdir(cache, { recursive: true });
    const files = [];
    for (const [name, path] of Object.entries(FONTS)) {
        const target = join(cache, name);
        if (!existsSync(target)) {
            const response = await fetch(`https://cdn.jsdelivr.net/fontsource/fonts/${path}`);
            if (!response.ok) throw new Error(`Could not fetch ${path}: ${response.status}`);
            await writeFile(target, Buffer.from(await response.arrayBuffer()));
        }
        files.push(target);
    }
    return files;
}

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const TITLE_X = 80;
const TITLE_WIDTH = 600;
const TITLE_STYLE = `font-family="Plus Jakarta Sans" font-weight="700" font-size="50" letter-spacing="-1.5" fill="${C.text}"`;
// Six lines fill the space between the name and the ARTICLES label.
const MAX_LINES = 6;

// Where a line of the title ends, drawn alone on a wide canvas, as
// brand-images.mjs checks og.png's headline.
function lineEnd(line, fontFiles) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="630" viewBox="0 0 4000 630"><text x="${TITLE_X}" y="315" ${TITLE_STYLE}>${escape(line)}</text></svg>`;
    const box = new Resvg(svg, {
        font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Plus Jakarta Sans" },
    }).getBBox();
    return box ? box.x + box.width : Infinity;
}

// Greedy wrapping by each line's rendered width: the renderer draws text but
// does not wrap it, and German runs a third longer than English. A line may
// also break after a word's own hyphen, as in "Manifest-V3-|Erweiterung". A
// piece wider than the title, or a title past six lines, throws rather than
// shrinks.
function wrap(file, text, fontFiles) {
    const limit = TITLE_X + TITLE_WIDTH;
    const pieces = text
        .split(" ")
        .flatMap((word, index) =>
            word.split(/(?<=-)/).map((part, at) => ({ part, space: index > 0 && at === 0 })),
        );
    const lines = [];
    let line = "";
    for (const { part, space } of pieces) {
        const longer = line ? `${line}${space ? " " : ""}${part}` : part;
        if (lineEnd(longer, fontFiles) <= limit) line = longer;
        else {
            if (!line || lineEnd(part, fontFiles) > limit)
                throw new Error(`${file}: "${part}" is wider than the title's ${TITLE_WIDTH}px.`);
            lines.push(line);
            line = part;
        }
    }
    if (line) lines.push(line);
    if (lines.length > MAX_LINES)
        throw new Error(`${file}: the title takes ${lines.length} lines, past ${MAX_LINES}.`);
    return lines;
}

const mark = (x, y, size) => `
  <g transform="translate(${x} ${y}) scale(${size / 32})">
    <rect width="32" height="32" rx="7" fill="${C.accent}"/>
    <circle cx="8.5" cy="23" r="2.5" fill="${C.surface}"/>
    <circle cx="16" cy="17" r="3.4" fill="${C.surface}"/>
    <circle cx="24" cy="10.2" r="4.5" fill="${C.surface}"/>
  </g>`;

const box = (x, y, w, h, { fill = C.surface, stroke = C.border, dash = false, r = 14 } = {}) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="3"${dash ? ' stroke-dasharray="10 8"' : ""}/>`;
const bar = (x, y, w, fill = C.border, h = 12) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`;
const arrow = (x1, y1, x2, y2, color = C.strong) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const back = (side) => [
        x2 - 16 * Math.cos(angle) + side * 8 * Math.sin(angle),
        y2 - 16 * Math.sin(angle) - side * 8 * Math.cos(angle),
    ];
    const [ax, ay] = back(1);
    const [bx, by] = back(-1);
    return `<line x1="${x1}" y1="${y1}" x2="${x2 - 12 * Math.cos(angle)}" y2="${y2 - 12 * Math.sin(angle)}" stroke="${color}" stroke-width="4"/>
  <polygon points="${x2},${y2} ${ax},${ay} ${bx},${by}" fill="${color}"/>`;
};
const tick = (x, y, color = C.accent) =>
    `<path d="M${x} ${y} l9 9 l17 -19" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
const checkbox = (x, y, on) =>
    `<rect x="${x}" y="${y}" width="30" height="30" rx="7" fill="${on ? C.accent : C.surface}" stroke="${on ? C.accent : C.strong}" stroke-width="3"/>` +
    (on ? tick(x + 6, y + 15, C.surface) : "");

// Each article's drawing, in the 400×400 panel on the right. Abstract on
// purpose: the diagrams in the article explain; the cover only signals the
// subject at a glance.
const MOTIFS = {
    // Three places code runs, one background that sends.
    "manifest-v3-extension-analytics": () => `
    ${box(20, 40, 110, 70)}${box(20, 165, 110, 70)}${box(20, 290, 110, 70)}
    ${arrow(130, 75, 200, 175)}${arrow(130, 200, 200, 200)}${arrow(130, 325, 200, 225)}
    ${box(206, 140, 120, 120, { fill: C.soft, stroke: C.accent })}
    <circle cx="246" cy="214" r="8" fill="${C.accent}"/><circle cx="266" cy="200" r="10" fill="${C.accent}"/><circle cx="288" cy="184" r="13" fill="${C.accent}"/>
    ${arrow(326, 200, 392, 200, C.accent)}`,
    // An extension leaves; the browser opens one page.
    "track-extension-uninstalls": () => `
    ${box(20, 120, 150, 150, { dash: true, fill: "none", stroke: C.strong })}
    ${bar(50, 175, 90)}${bar(50, 205, 60)}
    ${arrow(175, 195, 240, 195, C.accent)}
    ${box(246, 90, 150, 210, { fill: C.surface, stroke: C.accent })}
    <rect x="246" y="90" width="150" height="40" rx="14" fill="${C.soft}"/>
    <circle cx="268" cy="110" r="5" fill="${C.accent}"/><circle cx="286" cy="110" r="5" fill="${C.accent}"/>
    ${bar(268, 160, 106, C.border)}${bar(268, 190, 80, C.border)}${bar(268, 230, 106, C.accent, 30)}`,
    // A form of declarations, two of them ticked.
    "chrome-web-store-privacy-practices": () => `
    ${box(40, 30, 320, 340)}
    ${[0, 1, 2, 3, 4].map((i) => `${checkbox(70, 70 + i * 58, i === 1 || i === 3)}${bar(120, 79 + i * 58, i % 2 ? 180 : 140)}`).join("")}`,
    // A checklist ready to submit.
    "firefox-add-on-review-analytics": () => `
    ${box(60, 30, 280, 340)}
    ${[0, 1, 2, 3].map((i) => `<circle cx="110" cy="${100 + i * 72}" r="22" fill="${C.soft}"/>${tick(97, 100 + i * 72)}${bar(150, 94 + i * 72, i % 2 ? 140 : 160)}`).join("")}`,
    // The cookie gone, the trend still drawn.
    "cookieless-analytics": () => `
    <circle cx="130" cy="200" r="100" fill="none" stroke="${C.strong}" stroke-width="3" stroke-dasharray="10 8"/>
    <circle cx="100" cy="165" r="10" fill="${C.border}"/><circle cx="160" cy="185" r="8" fill="${C.border}"/><circle cx="115" cy="240" r="9" fill="${C.border}"/><circle cx="165" cy="245" r="7" fill="${C.border}"/>
    ${arrow(240, 200, 280, 200)}
    <circle cx="310" cy="250" r="16" fill="${C.accent}"/><circle cx="345" cy="205" r="22" fill="${C.accent}"/><circle cx="380" cy="150" r="28" fill="${C.accent}"/>`,
    // An address used for a region, then dropped.
    "privacy-respecting-analytics": () => `
    ${box(20, 150, 150, 100, { dash: true, fill: "none", stroke: C.strong })}
    ${bar(45, 192, 100, C.border, 16)}
    ${arrow(170, 200, 230, 200, C.accent)}
    ${box(236, 110, 160, 180, { fill: C.soft, stroke: C.accent })}
    <path d="M316 150 c-26 0 -40 20 -40 40 c0 30 40 70 40 70 c0 0 40 -40 40 -70 c0 -20 -14 -40 -40 -40 z" fill="${C.accent}"/>
    <circle cx="316" cy="190" r="13" fill="${C.soft}"/>`,
    // Nine questions, scored.
    "choosing-an-analytics-tool": () => `
    ${[0, 1, 2]
        .flatMap((row) =>
            [0, 1, 2].map((col) => {
                const x = 40 + col * 112;
                const y = 40 + row * 112;
                const on = (row * 3 + col) % 4 !== 3;
                return `${box(x, y, 96, 96, on ? { fill: C.soft, stroke: C.accent } : {})}${on ? tick(x + 33, y + 50) : bar(x + 28, y + 42, 40)}`;
            }),
        )
        .join("")}`,
    // Two approaches, side by side.
    "google-analytics-alternative": () => `
    ${box(20, 50, 170, 300)}
    ${bar(45, 90, 120)}${bar(45, 125, 90)}${bar(45, 160, 120)}${bar(45, 195, 70)}${bar(45, 230, 110)}${bar(45, 265, 90)}
    ${box(210, 50, 170, 300, { fill: C.soft, stroke: C.accent })}
    ${bar(235, 90, 120, C.accent)}${bar(235, 125, 70, C.accent)}
    <circle cx="255" cy="290" r="9" fill="${C.accent}"/><circle cx="285" cy="270" r="12" fill="${C.accent}"/><circle cx="320" cy="245" r="16" fill="${C.accent}"/>`,
    // The law articles are drawn as documents, never as maps or flags: where a
    // law applies is the subject, not a selling point. Canada: a federal law
    // with the provinces' own behind it.
    "analytics-and-canadian-privacy-law": () => `
    ${box(40, 40, 220, 280)}${box(80, 70, 220, 280)}
    ${box(120, 100, 240, 280, { fill: C.surface, stroke: C.accent })}
    ${bar(150, 140, 150)}${bar(150, 175, 110)}${bar(150, 210, 160)}${bar(150, 245, 90)}
    <circle cx="300" cy="320" r="26" fill="${C.soft}"/>${tick(287, 320)}`,
    // Europe: personal data, kept under lock.
    "analytics-and-the-gdpr": () => `
    ${box(40, 40, 230, 320)}
    ${bar(70, 85, 150)}${bar(70, 120, 110)}${bar(70, 155, 170, C.accent, 16)}${bar(70, 195, 130)}${bar(70, 230, 90)}
    ${box(220, 200, 150, 150, { fill: C.soft, stroke: C.accent })}
    <path d="M268 262 v-20 a27 27 0 0 1 54 0 v20" fill="none" stroke="${C.accent}" stroke-width="7" stroke-linecap="round"/>
    <rect x="256" y="260" width="78" height="62" rx="10" fill="${C.accent}"/>
    <circle cx="295" cy="287" r="8" fill="${C.soft}"/>`,
    // The United States: no one law, a different one in many states.
    "analytics-and-us-privacy-laws": () => `
    ${[0, 1, 2, 3]
        .flatMap((row) =>
            [0, 1, 2, 3].map((col) => {
                const on = [1, 6, 8, 11, 13].includes(row * 4 + col);
                return box(
                    30 + col * 88,
                    30 + row * 88,
                    74,
                    74,
                    on ? { fill: C.soft, stroke: C.accent, r: 12 } : { r: 12 },
                );
            }),
        )
        .join("")}
    ${[1, 6, 8, 11, 13].map((i) => `<circle cx="${67 + (i % 4) * 88}" cy="${67 + Math.floor(i / 4) * 88}" r="9" fill="${C.accent}"/>`).join("")}`,
    // Do I need privacy analytics? One question, two answers.
    "do-i-need-privacy-analytics": () => `
    <circle cx="90" cy="200" r="60" fill="${C.soft}" stroke="${C.accent}" stroke-width="3"/>
    <text x="90" y="222" text-anchor="middle" font-family="Plus Jakarta Sans" font-weight="700" font-size="64" fill="${C.accent}">?</text>
    ${arrow(155, 180, 240, 110, C.accent)}${arrow(155, 220, 240, 290)}
    ${box(246, 60, 140, 100, { fill: C.soft, stroke: C.accent })}
    <circle cx="280" cy="125" r="8" fill="${C.accent}"/><circle cx="310" cy="110" r="11" fill="${C.accent}"/><circle cx="345" cy="92" r="15" fill="${C.accent}"/>
    ${box(246, 240, 140, 100)}${bar(270, 280, 90)}${bar(270, 305, 60)}`,
    // A link, its tags read off one by one.
    "utm-campaign-tracking-without-cookies": () => `
    ${box(20, 60, 360, 56, { fill: C.surface, stroke: C.strong })}${bar(44, 82, 130)}${bar(190, 82, 60, C.accent)}${bar(262, 82, 90, C.accent)}
    ${arrow(220, 120, 120, 186, C.accent)}${arrow(306, 120, 306, 186, C.accent)}
    ${box(40, 190, 160, 70, { fill: C.soft, stroke: C.accent })}${bar(64, 218, 110, C.accent)}
    ${box(226, 190, 160, 70, { fill: C.soft, stroke: C.accent })}${bar(250, 218, 90, C.accent)}
    ${box(40, 290, 346, 70, { dash: true, fill: "none", stroke: C.strong })}${bar(64, 318, 160)}`,
    // A funnel: three steps, each narrower than the last.
    "conversion-tracking-without-cookies": () => `
    ${box(20, 60, 360, 70, { fill: C.soft, stroke: C.accent })}
    ${box(70, 165, 260, 70, { fill: C.soft, stroke: C.accent })}
    ${box(130, 270, 140, 70, { fill: C.accent, stroke: C.accent })}
    ${tick(186, 305, C.surface)}`,
    // An answer in a chat, and a link out of it to a page.
    "ai-assistant-traffic": () => `
    ${box(20, 50, 220, 160, { fill: C.surface, stroke: C.strong })}
    ${bar(46, 86, 150)}${bar(46, 116, 120)}${bar(46, 150, 90, C.accent, 16)}
    <path d="M60 210 l0 34 l34 -34 z" fill="${C.surface}" stroke="${C.strong}" stroke-width="3" stroke-linejoin="round"/>
    ${box(246, 200, 150, 170, { fill: C.soft, stroke: C.accent })}
    ${bar(270, 236, 100, C.accent)}${bar(270, 266, 70)}${bar(270, 296, 90)}
    ${arrow(180, 158, 244, 204, C.accent)}`,
    // A question to an assistant, totals coming back.
    "ask-your-analytics-with-mcp": () => `
    ${box(20, 70, 180, 120, { fill: C.surface, stroke: C.strong })}
    ${bar(44, 104, 120)}${bar(44, 134, 80)}
    ${arrow(204, 110, 250, 110, C.accent)}${arrow(250, 160, 204, 160)}
    ${box(256, 60, 140, 140, { fill: C.soft, stroke: C.accent })}
    <rect x="282" y="140" width="18" height="40" rx="4" fill="${C.accent}"/><rect x="314" y="115" width="18" height="65" rx="4" fill="${C.accent}"/><rect x="346" y="95" width="18" height="85" rx="4" fill="${C.accent}"/>
    ${box(20, 240, 376, 110, { dash: true, fill: "none", stroke: C.strong })}${bar(46, 276, 200)}${bar(46, 306, 140)}`,
    // Time a page was visible, the hidden stretch left out.
    "bounce-rate-and-visit-duration": () => `
    <circle cx="200" cy="150" r="92" fill="${C.soft}" stroke="${C.accent}" stroke-width="4"/>
    <path d="M200 150 L200 84" stroke="${C.accent}" stroke-width="7" stroke-linecap="round"/>
    <path d="M200 150 L246 176" stroke="${C.accent}" stroke-width="7" stroke-linecap="round"/>
    <circle cx="200" cy="150" r="9" fill="${C.accent}"/>
    ${bar(20, 300, 110, C.accent, 24)}${box(140, 300, 120, 24, { dash: true, fill: "none", stroke: C.strong, r: 12 })}${bar(270, 300, 60, C.accent, 24)}${bar(340, 300, 56, C.accent, 24)}`,
    // Purchases, each adding its amount to its source's sum; the smallest row left blank.
    "revenue-by-source-without-cookies": () => `
    ${box(20, 60, 150, 90, { fill: C.surface, stroke: C.strong })}${bar(44, 90, 100)}${bar(44, 116, 60, C.accent)}
    ${box(20, 200, 150, 90, { fill: C.surface, stroke: C.strong })}${bar(44, 230, 100)}${bar(44, 256, 80, C.accent)}
    ${arrow(176, 105, 236, 120, C.accent)}${arrow(176, 245, 236, 200, C.accent)}
    ${bar(246, 100, 130, C.accent, 30)}${bar(246, 160, 150, C.accent, 30)}
    ${box(246, 220, 150, 30, { dash: true, fill: "none", stroke: C.strong, r: 15 })}
    ${box(20, 320, 376, 40, { fill: C.soft, stroke: C.accent })}${bar(44, 334, 180, C.accent)}`,
    // Moving with your history: another tool's days, shaded, carried into the
    // chart and running straight on into its own.
    "move-from-google-analytics": () => movedHistory(),
    "switch-from-plausible": () => movedHistory(),
    "switch-from-fathom": () => movedHistory(),
    // Installing on a platform: one tag in the head of a page, and every page
    // under it counted.
    "wordpress-analytics-without-cookies": () => tagInHead(),
    "webflow-analytics-without-cookies": () => tagInHead(),
    "ghost-analytics": () => tagInHead(),
    "google-tag-manager-cookieless-analytics": () => tagInHead(),
};

function tagInHead() {
    return `
    ${box(20, 40, 376, 320, { fill: C.surface, stroke: C.strong })}
    ${box(40, 60, 336, 72, { fill: C.soft, stroke: C.accent })}
    <text x="62" y="108" font-family="IBM Plex Mono" font-weight="500" font-size="30" fill="${C.accent}">&lt;script&gt;</text>
    ${bar(40, 154, 220)}${bar(40, 176, 290)}
    ${[40, 58, 74, 90, 108, 124, 140].map((h, i) => `<rect x="${60 + i * 44}" y="${340 - h}" width="26" height="${h}" rx="5" fill="${C.accent}"/>`).join("")}`;
}

function movedHistory() {
    const heights = [70, 95, 85, 120, 110, 150, 140, 175, 165, 200, 215, 235];
    return `
    ${box(20, 50, 376, 300)}
    <rect x="34" y="64" width="196" height="272" rx="10" fill="${C.raised}" stroke="${C.border}"/>
    ${bar(48, 80, 120, C.strong, 10)}
    ${heights
        .map((h, i) => {
            const x = 48 + i * 28;
            const own = i >= 7;
            return `<rect x="${x}" y="${320 - h}" width="18" height="${h}" rx="5" fill="${own ? C.accent : C.border}"/>`;
        })
        .join("")}
    ${arrow(150, 40, 220, 40, C.accent)}`;
}

function cover(lines, label, motif) {
    const top = 315 - ((lines.length - 1) * 62) / 2 + 18;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${C.surface}"/>
  <rect x="740" y="0" width="460" height="630" fill="${C.raised}"/>
  ${mark(80, 70, 40)}
  <text x="136" y="99" font-family="Plus Jakarta Sans" font-weight="700" font-size="26" fill="${C.text}">AnalyticsTrend</text>
  ${lines
      .map(
          (line, index) =>
              `<text x="${TITLE_X}" y="${top + index * 62}" ${TITLE_STYLE}>${escape(line)}</text>`,
      )
      .join("\n  ")}
  <text x="80" y="560" font-family="IBM Plex Mono" font-weight="500" font-size="18" letter-spacing="2" fill="${C.accent}">${escape(label)}</text>
  <g transform="translate(770 115)">${motif()}</g>
</svg>`;
}

const fontFiles = await fonts();
for (const locale of LOCALES) {
    // The label under the title is the docs' own word for the section.
    const { default: messages } = await import(
        pathToFileURL(join(docs, ".vitepress", "i18n", "messages", `${locale}.ts`)).href
    );
    const label = messages.navArticles.toLocaleUpperCase(locale);
    const dir = articlesDir(locale);
    for (const name of (await readdir(dir)).filter(
        (file) => file.endsWith(".md") && file !== "index.md",
    )) {
        const slug = name.replace(/\.md$/, "");
        const motif = MOTIFS[slug];
        if (!motif) throw new Error(`No cover drawing for ${slug}: add one to MOTIFS.`);
        const title = /^title:\s*"?(.*?)"?\s*$/m.exec(await readFile(join(dir, name), "utf8"))?.[1];
        if (!title) throw new Error(`${locale}/${name} has no title.`);
        const path = coverPath(slug, locale);
        const png = new Resvg(cover(wrap(path, title, fontFiles), label, motif), {
            fitTo: { mode: "width", value: 1200 },
            font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Plus Jakarta Sans" },
        })
            .render()
            .asPng();
        await mkdir(dirname(join(docs, "public", path)), { recursive: true });
        await writeFile(join(docs, "public", path), png);
        console.log(`Wrote docs/public${path}`);
    }
}
