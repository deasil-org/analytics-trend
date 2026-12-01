// Renders the brand images in public/ from their sources, so a colour change
// is one edit and a rerun rather than a drawing session:
//
//   pnpm --filter web brand-images
//
// The icons come from public/favicon.svg. The sharing image (og.png) comes from
// the template below, in the light theme's colours (tokens.ts). Brand files are
// exempt from the colour guard because browsers and crawlers render them
// without the app's stylesheet.
//
// A development tool. It fetches the two TTF faces it draws text with once,
// into node_modules/.cache, because the renderer needs TTF and the app bundles
// only woff2. Nothing at runtime fetches a font.
import { Resvg } from "@resvg/resvg-js";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = join(root, "public");
const docsPublicDir = join(root, "..", "docs", "public");
const cache = join(root, "node_modules", ".cache", "brand-images");

const FONTS = {
    "jakarta-700.ttf": "plus-jakarta-sans@latest/latin-700-normal.ttf",
    "jakarta-400.ttf": "plus-jakarta-sans@latest/latin-400-normal.ttf",
    "plex-mono-500.ttf": "ibm-plex-mono@latest/latin-500-normal.ttf",
};

// The light theme, from app/styles/tokens.ts.
const LIGHT = {
    surface: "#ffffff",
    text: "#1d1640",
    textMuted: "#6b6590",
    accent: "#6a4cff",
    border: "#e7e2fb",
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

function render(svg, width, fontFiles = []) {
    const resvg = new Resvg(svg, {
        fitTo: { mode: "width", value: width },
        font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Plus Jakarta Sans" },
    });
    return resvg.render().asPng();
}

const mark = (x, y, size) => `
  <g transform="translate(${x} ${y}) scale(${size / 32})">
    <rect width="32" height="32" rx="7" fill="${LIGHT.accent}"/>
    <circle cx="8.5" cy="23" r="2.5" fill="${LIGHT.surface}"/>
    <circle cx="16" cy="17" r="3.4" fill="${LIGHT.surface}"/>
    <circle cx="24" cy="10.2" r="4.5" fill="${LIGHT.surface}"/>
  </g>`;

// The sharing image's words in each language: the
// headline over two lines, the line under it, and the claims. Each page names
// its own language's image (lib/seo.ts, ogImage). English is og.png, as it
// always was.
const OG_TEXT = {
    en: [
        "Product analytics without",
        "the cookie banner.",
        "For websites, browser extensions and any app that sends HTTP.",
        "NO COOKIES · NO FINGERPRINTING · NO IP ADDRESSES KEPT",
    ],
    fr: [
        "L’analyse produit",
        "sans bandeau cookies.",
        "Pour les sites web, les extensions et toute app qui parle HTTP.",
        "AUCUN COOKIE · AUCUNE EMPREINTE · AUCUNE IP CONSERVÉE",
    ],
    es: [
        "Analítica de producto",
        "sin banner de cookies.",
        "Para sitios web, extensiones y cualquier app que use HTTP.",
        "SIN COOKIES · SIN HUELLA DIGITAL · SIN GUARDAR IP",
    ],
    pt: [
        "Análise de produto",
        "sem banner de cookies.",
        "Para sites, extensões e qualquer app que use HTTP.",
        "SEM COOKIES · SEM IMPRESSÃO DIGITAL · SEM GUARDAR IP",
    ],
    de: [
        "Produktanalyse",
        "ohne Cookie-Banner.",
        "Für Websites, Browsererweiterungen und jede App mit HTTP.",
        "KEINE COOKIES · KEIN FINGERPRINTING · KEINE IP GESPEICHERT",
    ],
};

// Each line as a text node with its own style, so a line can be measured alone.
const OG_LINES = [
    {
        y: 250,
        style: `font-family="Plus Jakarta Sans" font-weight="700" font-size="68" letter-spacing="-2" fill="${LIGHT.text}"`,
    },
    {
        y: 335,
        style: `font-family="Plus Jakarta Sans" font-weight="700" font-size="68" letter-spacing="-2" fill="${LIGHT.text}"`,
    },
    {
        y: 405,
        style: `font-family="Plus Jakarta Sans" font-weight="400" font-size="28" fill="${LIGHT.textMuted}"`,
    },
    {
        y: 550,
        style: `font-family="IBM Plex Mono" font-weight="500" font-size="18" letter-spacing="2" fill="${LIGHT.accent}"`,
    },
];

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const og = (
    words,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${LIGHT.surface}"/>
  ${mark(80, 76, 40)}
  <text x="136" y="105" font-family="Plus Jakarta Sans" font-weight="700" font-size="26" fill="${LIGHT.text}">AnalyticsTrend</text>
  ${OG_LINES.map((line, index) => `<text x="80" y="${line.y}" ${line.style}>${escape(words[index])}</text>`).join("\n  ")}
  <rect x="80" y="500" width="1040" height="1" fill="${LIGHT.border}"/>
</svg>`;

// German runs a third longer than English, and an image that clips its
// headline goes unnoticed: each line is drawn alone on a wide canvas and must
// end inside the 80px margin.
function checkFits(locale, words, fontFiles) {
    OG_LINES.forEach((line, index) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="630" viewBox="0 0 4000 630"><text x="80" y="${line.y}" ${line.style}>${escape(words[index])}</text></svg>`;
        const box = new Resvg(svg, {
            font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Plus Jakarta Sans" },
        }).getBBox();
        if (!box || box.x + box.width > 1120) {
            throw new Error(
                `og.${locale}.png: line ${index + 1} ("${words[index]}") ends at ${box ? Math.round(box.x + box.width) : "?"}px, past 1120px.`,
            );
        }
    });
}

const favicon = await readFile(join(publicDir, "favicon.svg"), "utf8");
for (const [name, width] of [
    ["favicon.png", 32],
    ["apple-touch-icon.png", 180],
    ["icon-192.png", 192],
    ["icon-512.png", 512],
]) {
    await writeFile(join(publicDir, name), render(favicon, width));
    console.log(`Wrote public/${name} (${width}px)`);
}

// favicon.ico, because Bing asks for it first and uses no SVG: 16, 32 and 48
// pixel PNGs in one ICO container, which every reader since Vista accepts.
function ico(images) {
    const header = Buffer.alloc(6 + images.length * 16);
    header.writeUInt16LE(0, 0);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(images.length, 4);
    let offset = header.length;
    images.forEach(([size, png], index) => {
        const entry = 6 + index * 16;
        header[entry] = size >= 256 ? 0 : size;
        header[entry + 1] = size >= 256 ? 0 : size;
        header.writeUInt16LE(1, entry + 4);
        header.writeUInt16LE(32, entry + 6);
        header.writeUInt32LE(png.length, entry + 8);
        header.writeUInt32LE(offset, entry + 12);
        offset += png.length;
    });
    return Buffer.concat([header, ...images.map(([, png]) => png)]);
}
await writeFile(
    join(publicDir, "favicon.ico"),
    ico([16, 32, 48].map((size) => [size, render(favicon, size)])),
);
console.log("Wrote public/favicon.ico (16, 32 and 48px)");

const fontFiles = await fonts();
for (const [locale, words] of Object.entries(OG_TEXT)) {
    checkFits(locale, words, fontFiles);
    const name = locale === "en" ? "og.png" : `og.${locale}.png`;
    const png = render(og(words), 1200, fontFiles);
    await writeFile(join(publicDir, name), png);
    // The docs share the website's image in each language.
    await writeFile(join(docsPublicDir, name), png);
    console.log(`Wrote public/${name} and the docs' (1200×630)`);
}
