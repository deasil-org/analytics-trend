import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseSync } from "oxc-parser";

// The human text written in a source file: what the
// guard against untranslated text looks for, and what a translated prose
// page's lock entry hashes. A development tool, read by tests and scripts and
// never by the app.

export type FoundText = { text: string; line: number };

// Attributes a person reads or hears. Every other attribute is markup.
const READ_ATTRIBUTES = new Set(["aria-label", "title", "placeholder", "alt", "label"]);

// Object keys whose string value is interface text kept in data: a nav's
// labels, a footer's headings, a loader's error for the form to show.
const TEXT_KEYS = new Set([
    "label",
    "heading",
    "title",
    "description",
    "imageAlt",
    "text",
    "question",
    "answer",
    "summary",
    "placeholder",
    "alt",
    "error",
    "caption",
    "hint",
    "lede",
    "eyebrow",
]);

// A plain string that reads as a phrase: a capital, then more words.
const PHRASE = /^[A-Z][a-z'’]+(?: [a-z'’]+)+/;

// A template string that is code: braces, tags, quotes, an assignment, a
// comment. Not a semicolon, which a sentence has too.
const TEMPLATE_CODE = /[{}<>"=]|\/\//;
// A class name, a path, a URL, a key or a quoted keyword: markup, not words.
const MARKUP_TOKEN = /\S*[-/_.:#?&@\\']\S*/g;

const hasLetters = (text: string) => /\p{L}/u.test(text);
const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

type Node = { type: string; start: number; [key: string]: unknown };

function isNode(value: unknown): value is Node {
    return typeof value === "object" && value !== null && typeof (value as Node).type === "string";
}

function elementName(node: Node): string | undefined {
    const opening = node.openingElement as Node | undefined;
    const name = opening?.name as Node | undefined;
    return name?.type === "JSXIdentifier" ? (name.name as string) : undefined;
}

// Strings no reader sees: modules, errors thrown for a developer, the console
// and the server's log.
function isDeveloperText(parent: Node | undefined): boolean {
    if (!parent) return false;
    if (
        parent.type === "ImportDeclaration" ||
        parent.type === "ExportAllDeclaration" ||
        parent.type === "ExportNamedDeclaration"
    )
        return true;
    if (parent.type === "TSLiteralType") return true;
    // An error for a developer, or a response body only a crawler or a script reads.
    if (parent.type === "NewExpression")
        return /(Error|^Response)$/.test(((parent.callee as Node).name as string) ?? "");
    if (parent.type === "CallExpression") {
        const callee = parent.callee as Node;
        if (callee.type !== "MemberExpression") return false;
        const object = callee.object as Node;
        const logger =
            object.type === "MemberExpression" ? (object.property as Node).name : object.name;
        return logger === "console" || logger === "log" || logger === "logger";
    }
    return false;
}

export function sourceTextOf(filename: string, code: string): FoundText[] {
    const { program } = parseSync(filename, code);
    const found: { text: string; start: number }[] = [];
    const seen = new Set<number>();
    const add = (text: string, start: number) => {
        const clean = tidy(text);
        if (!clean || !hasLetters(clean) || seen.has(start)) return;
        seen.add(start);
        found.push({ text: clean, start });
    };

    // A template string's words: `${n}% back in week ${w}` is a sentence as much
    // as a plain string is. One that is code (a snippet, a query string), markup
    // (a class list) or a catalog key built from parts (`${id}Title`) has none.
    const addTemplate = (node: Node) => {
        const quasis = (node.quasis as Node[]).map((quasi) => ({
            text: (quasi.value as { cooked?: string }).cooked ?? "",
            start: quasi.start,
        }));
        const whole = quasis.map(({ text }) => text).join("");
        if (TEMPLATE_CODE.test(whole) || !/\s/.test(whole)) return;
        for (const { text, start } of quasis)
            if (/\p{L}{2,}/u.test(text.replace(MARKUP_TOKEN, ""))) add(text, start);
    };

    function visit(node: Node, parents: Node[], inCode: boolean, inMeta: boolean) {
        const parent = parents[parents.length - 1];

        if (node.type === "JSXElement" && ["code", "pre", "kbd"].includes(elementName(node) ?? ""))
            inCode = true;
        if (node.type === "FunctionDeclaration" && (node.id as Node | null)?.name === "meta")
            inMeta = true;

        if (node.type === "JSXAttribute") {
            const name = (node.name as Node).name as string;
            if (!READ_ATTRIBUTES.has(name)) {
                // className, href, data-*: markup. But an element passed through one,
                // a table's cell={(row) => <span>…</span>}, is read like any other.
                const value = node.value as Node | null;
                if (value?.type === "JSXExpressionContainer" && value.expression)
                    visit(value.expression as Node, [...parents, node, value], inCode, inMeta);
                return;
            }
            const value = node.value as Node | null;
            if (value?.type === "Literal" && typeof value.value === "string")
                add(value.value, value.start);
            // Every string the expression can give, `open ? "Close" : "Open"` as
            // much as "Close", but not a catalog key it looks up.
            const read = (each: Node) => {
                const words =
                    typeof each.value === "string" &&
                    /\p{L}{2,}/u.test(each.value.replace(MARKUP_TOKEN, ""));
                if (
                    each.type === "Literal" &&
                    words &&
                    !/^[a-z][A-Za-z0-9]*$/.test(each.value as string)
                )
                    add(each.value as string, each.start);
                if (each.type === "TemplateLiteral") return addTemplate(each);
                for (const [key, child] of Object.entries(each)) {
                    if (key === "type" || key === "start" || key === "end") continue;
                    for (const item of Array.isArray(child) ? child : [child])
                        if (isNode(item)) read(item);
                }
            };
            if (value?.type === "JSXExpressionContainer") read(value.expression as Node);
            return;
        }

        if (!inCode) {
            if (node.type === "JSXText") {
                const raw = node.value as string;
                add(raw, node.start + (raw.length - raw.trimStart().length));
            }
            if (node.type === "JSXExpressionContainer") {
                const expression = node.expression as Node;
                if (expression.type === "Literal" && typeof expression.value === "string")
                    add(expression.value, expression.start);
                if (expression.type === "TemplateLiteral") {
                    for (const quasi of expression.quasis as Node[])
                        add(
                            ((quasi.value as { cooked?: string }).cooked ?? "") as string,
                            quasi.start,
                        );
                }
            }
            if (node.type === "Property" && !node.computed) {
                const key = node.key as Node;
                const keyName = (key.type === "Identifier" ? key.name : key.value) as string;
                const value = node.value as Node;
                // A camelCase identifier there is a catalog key, which the page looks up, not text.
                const isKey =
                    typeof value.value === "string" && /^[a-z][A-Za-z0-9]*$/.test(value.value);
                if (
                    (TEXT_KEYS.has(keyName) ||
                        (inMeta && ["title", "description", "imageAlt"].includes(keyName))) &&
                    value.type === "Literal" &&
                    typeof value.value === "string" &&
                    !isKey
                ) {
                    add(value.value, value.start);
                }
            }
            // A template string's words, wherever it is: `${n}% back in week ${w}`
            // is a sentence as much as a plain string is. One that is code (a
            // snippet, a query string) or markup (a class list) has none.
            // A template a style or data property holds (border: `1px solid ${c}`)
            // is markup; one a text key holds (label: `Pages of ${list}`) is words.
            const keyName =
                parent?.type === "Property"
                    ? (((parent.key as Node).name ?? (parent.key as Node).value) as string)
                    : null;
            if (
                node.type === "TemplateLiteral" &&
                !isDeveloperText(parent) &&
                (keyName === null || TEXT_KEYS.has(keyName))
            )
                addTemplate(node);
            if (
                node.type === "Literal" &&
                typeof node.value === "string" &&
                PHRASE.test(node.value) &&
                !isDeveloperText(parent)
            ) {
                // A property's key is a name, not text.
                if (!(parent?.type === "Property" && parent.key === node))
                    add(node.value, node.start);
            }
        }

        for (const [key, value] of Object.entries(node)) {
            if (key === "type" || key === "start" || key === "end") continue;
            const children = Array.isArray(value) ? value : [value];
            for (const child of children)
                if (isNode(child)) visit(child, [...parents, node], inCode, inMeta);
        }
    }

    visit(program as unknown as Node, [], false, false);
    const lineStarts = [0];
    for (let i = 0; i < code.length; i++) if (code[i] === "\n") lineStarts.push(i + 1);
    const lineOf = (offset: number) => {
        let line = 0;
        while (line + 1 < lineStarts.length && lineStarts[line + 1]! <= offset) line++;
        return line + 1;
    };
    return found
        .sort((a, b) => a.start - b.start)
        .map(({ text, start }) => ({ text, line: lineOf(start) }));
}

export function sourceText(file: string): FoundText[] {
    return sourceTextOf(file, readFileSync(file, "utf8"));
}

/** A hash of a file's human text in order, so a change to the words changes it and a change to the code around them does not. */
export function sourceTextHash(file: string): string {
    const text = sourceText(file)
        .map(({ text }) => text)
        .join("\n");
    return createHash("sha256").update(text).digest("hex").slice(0, 16);
}
