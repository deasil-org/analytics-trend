// The contact address as three images, "info", "@" and "analyticstrend.com",
// so the address is never text in the page for a
// bot to collect. Drawn in the site's text colour on a clear background, at
// twice their shown size; the dark theme inverts them in CSS. Run once, and
// again if the address or the font changes:
//
//   node apps/web/scripts/contact-images.mjs
//
// The font comes from the same cache as brand-images.mjs, fetched once.
import { Resvg } from "@resvg/resvg-js";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cache = join(root, "node_modules", ".cache", "brand-images");
const out = join(root, "public", "contact");
const FONT = { file: "jakarta-400.ttf", source: "plus-jakarta-sans@latest/latin-400-normal.ttf" };
const TEXT = "#1d1640";
const SIZE = 32;
const HEIGHT = 44;

async function font() {
    await mkdir(cache, { recursive: true });
    const target = join(cache, FONT.file);
    if (!existsSync(target)) {
        const response = await fetch(`https://cdn.jsdelivr.net/fontsource/fonts/${FONT.source}`);
        if (!response.ok) throw new Error(`Could not fetch ${FONT.source}: ${response.status}`);
        await writeFile(target, Buffer.from(await response.arrayBuffer()));
    }
    return target;
}

// Measured by a first render, so each image is cut to its letters: the
// glyphs' own side spacing would otherwise show as a gap between the three
// parts ("info  @  analyticstrend.com"); the stylesheet puts the one gap the
// address needs between them. A pixel on each side keeps the letters'
// antialiased edges, and the width is even so the image draws at exactly half.
function render(text, fontFile, width, x = 0) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}">
  <text x="${x}" y="32" font-family="Plus Jakarta Sans" font-size="${SIZE}" fill="${TEXT}">${text}</text>
</svg>`;
    return new Resvg(svg, {
        font: {
            fontFiles: [fontFile],
            loadSystemFonts: false,
            defaultFontFamily: "Plus Jakarta Sans",
        },
    });
}

const fontFile = await font();
await mkdir(out, { recursive: true });
for (const [name, text] of [
    ["info", "info"],
    ["at", "@"],
    ["domain", "analyticstrend.com"],
]) {
    const box = render(text, fontFile, 600).getBBox();
    const ink = Math.ceil(box?.width ?? 0) + 2;
    const width = ink + (ink % 2);
    await writeFile(
        join(out, `${name}.png`),
        render(text, fontFile, width, 1 - (box?.x ?? 0))
            .render()
            .asPng(),
    );
    console.log(`${name}.png ${width}×${HEIGHT}`);
}
