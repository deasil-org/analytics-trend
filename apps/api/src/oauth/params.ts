// How the OAuth endpoints read the parameters a client sends.

/** A parameter that carries something, or null: one missing, empty or not a string is as good as not sent. */
export const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);

/** A form body's fields, and the first name sent more than once, if one was. */
export class Form {
    constructor(
        readonly fields: Record<string, string>,
        readonly repeated: string | null,
    ) {}
}

/**
 * A form body (application/x-www-form-urlencoded), each name read once. A
 * parameter may not be sent twice (RFC 6749 §3.1, §3.2), and reading the last
 * would let a second code or resource stand in for the one that was checked,
 * so a repeated name is kept for the endpoint to refuse.
 */
export function parseForm(body: string): Form {
    // A Map, then fromEntries, so a name such as __proto__ is a field like any other.
    const fields = new Map<string, string>();
    let repeated: string | null = null;
    for (const [name, value] of new URLSearchParams(body)) {
        if (fields.has(name)) repeated ??= name;
        else fields.set(name, value);
    }
    return new Form(Object.fromEntries(fields), repeated);
}
