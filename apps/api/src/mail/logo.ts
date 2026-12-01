import { deflateSync } from "node:zlib";

// AnalyticsTrend's mark for emails, drawn here from the same geometry as
// apps/web/app/ui/logo.tsx (a 32-unit square, rounded 7, with three points),
// as a PNG at twice the size it is shown. Drawn in code rather than kept as a
// file: production runs dist/, which tsc fills with no assets, and the mark
// cannot drift from the web's. It travels inside each email as an inline
// attachment, so opening one loads nothing from anywhere.

export const LOGO_CID = "logo@analyticstrend";

const SIZE = 56;
const UNIT = SIZE / 32;
const SAMPLES = 4;
const BRAND = [0x6a, 0x4c, 0xff] as const;
const WHITE = [255, 255, 255] as const;
const POINTS = [
    [8.5, 23, 2.5],
    [16, 17, 3.4],
    [24, 10.2, 4.5],
] as const;

function inSquare(x: number, y: number): boolean {
    const r = 7;
    if (x < 0 || y < 0 || x > 32 || y > 32) return false;
    const cx = Math.min(Math.max(x, r), 32 - r);
    const cy = Math.min(Math.max(y, r), 32 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function inPoint(x: number, y: number): boolean {
    return POINTS.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});

function crc32(bytes: Buffer): number {
    let c = 0xffffffff;
    for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
}

function draw(): Buffer {
    const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
    for (let py = 0; py < SIZE; py++) {
        const row = py * (SIZE * 4 + 1);
        for (let px = 0; px < SIZE; px++) {
            // Supersampled, so the curves are smooth: average the colour of the
            // covered samples, and let the share covered set the opacity.
            let r = 0;
            let g = 0;
            let b = 0;
            let covered = 0;
            for (let sy = 0; sy < SAMPLES; sy++) {
                for (let sx = 0; sx < SAMPLES; sx++) {
                    const x = (px + (sx + 0.5) / SAMPLES) / UNIT;
                    const y = (py + (sy + 0.5) / SAMPLES) / UNIT;
                    if (!inSquare(x, y)) continue;
                    const [cr, cg, cb] = inPoint(x, y) ? WHITE : BRAND;
                    r += cr;
                    g += cg;
                    b += cb;
                    covered++;
                }
            }
            const at = row + 1 + px * 4;
            if (covered > 0) {
                raw[at] = Math.round(r / covered);
                raw[at + 1] = Math.round(g / covered);
                raw[at + 2] = Math.round(b / covered);
            }
            raw[at + 3] = Math.round((covered / (SAMPLES * SAMPLES)) * 255);
        }
    }

    const header = Buffer.alloc(13);
    header.writeUInt32BE(SIZE, 0);
    header.writeUInt32BE(SIZE, 4);
    header[8] = 8; // bits per channel
    header[9] = 6; // RGBA
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk("IHDR", header),
        chunk("IDAT", deflateSync(raw)),
        chunk("IEND", Buffer.alloc(0)),
    ]);
}

let drawn: Buffer | null = null;

export function logoPng(): Buffer {
    drawn ??= draw();
    return drawn;
}
