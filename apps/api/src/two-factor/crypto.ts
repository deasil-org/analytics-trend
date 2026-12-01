import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// The key a second factor's secret is sealed with: its
// own, so changing SESSION_SECRET never locks anyone out, and read the same way
// as that one, as 64 hex characters from the environment.
//
// Generate one with:
//   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
export function getTwoFactorKey(): Buffer {
    const secret = process.env.TWO_FACTOR_KEY;
    if (!secret) {
        throw new Error(
            "TWO_FACTOR_KEY is not set. Generate one with: " +
                `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
        );
    }
    const key = Buffer.from(secret, "hex");
    if (key.length !== 32) {
        throw new Error(
            `TWO_FACTOR_KEY must decode to exactly 32 bytes (64 hex characters); got ${key.length} bytes.`,
        );
    }
    return key;
}

/** AES-256-GCM, stored as iv.tag.ciphertext in base64url. */
export function sealSecret(secret: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", getTwoFactorKey(), iv);
    const sealed = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
    return [iv, cipher.getAuthTag(), sealed].map((part) => part.toString("base64url")).join(".");
}

/** Throws when the value was sealed with another key, or changed. */
export function openSecret(sealed: string): string {
    const [iv, tag, data] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
    if (!iv || !tag || !data) throw new Error("Not a sealed secret");
    const decipher = createDecipheriv("aes-256-gcm", getTwoFactorKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
