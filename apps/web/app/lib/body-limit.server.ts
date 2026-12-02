import { Transform, type Readable } from "node:stream";

// The dashboard hands each body to React Router unread, and request.formData()
// reads it whole into memory, so a body has a ceiling: just above the largest
// real upload, a 50 MB import (PLAUSIBLE_MAX_UPLOAD).
export const MAX_BODY_BYTES = 55 * 1024 * 1024;

/** Whether a request declares a body over the limit, so it can be refused before it is read. */
export function declaredTooLarge(
    headers: Record<string, string | string[] | undefined>,
    max = MAX_BODY_BYTES,
): boolean {
    const length = Number(headers["content-length"]);
    return Number.isFinite(length) && length > max;
}

/** The body, stopped with an error once more than `max` bytes have arrived (a chunked body declares no length). */
export function limitBody(body: Readable, max = MAX_BODY_BYTES): Readable {
    let seen = 0;
    const limited = new Transform({
        transform(chunk: Buffer, _encoding, done) {
            seen += chunk.length;
            if (seen > max) done(new Error(`The body is over ${max} bytes.`));
            else done(null, chunk);
        },
    });
    body.on("error", (error) => limited.destroy(error));
    return body.pipe(limited);
}
