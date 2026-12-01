import { describe, expect, it } from "vitest";
import { translator } from "../../i18n/locale.ts";
import { ActionButton, Heading, Layout, NoticeFooter, Paragraph, SentBy } from "./parts.tsx";
import { axeViolations, renderEmail } from "./render-test.ts";

const LINK = "https://app.test/confirm-email/" + "a".repeat(300);

function sample(footer = <SentBy />) {
    return (
        <Layout
            locale="en"
            title="Confirm your email"
            preview="A line for the inbox"
            footer={footer}
        >
            <Heading>Confirm your email</Heading>
            <Paragraph>Some words.</Paragraph>
            <ActionButton href={LINK}>Confirm my email</ActionButton>
        </Layout>
    );
}

describe("Layout", () => {
    it("is an English document with one heading, the logo from inside the email, and the wordmark", async () => {
        const { document } = await renderEmail(sample());
        expect(document.documentElement.getAttribute("lang")).toBe("en");
        expect(document.title).toBe("Confirm your email");
        expect(document.querySelectorAll("h1")).toHaveLength(1);
        const logo = document.querySelector("img")!;
        expect(logo.getAttribute("src")).toBe("cid:logo@analyticstrend");
        // The wordmark beside it names the brand, so the image adds no words.
        expect(logo.getAttribute("alt")).toBe("");
        expect(document.body.textContent).toContain("AnalyticsTrend");
    });

    it("puts the preview text first, for the inbox", async () => {
        const { document } = await renderEmail(sample());
        expect(document.body.textContent!.trimStart().startsWith("A line for the inbox")).toBe(
            true,
        );
    });

    it("declares light and dark, and switches colours in dark mode", async () => {
        const { html } = await renderEmail(sample());
        expect(html).toContain('name="color-scheme" content="light dark"');
        expect(html).toContain("@media (prefers-color-scheme: dark)");
        expect(html).toContain("#1b1c20");
    });

    it("keeps the card to 560 pixels and breaks long links", async () => {
        const { html } = await renderEmail(sample());
        expect(html).toMatch(/max-width:\s*560px/);
        expect(html).toMatch(/word-break:\s*break-all/);
    });

    it("has no accessibility violations", async () => {
        const { html } = await renderEmail(sample());
        expect(await axeViolations(html)).toEqual([]);
    });
});

describe("ActionButton", () => {
    it("is a link at least 44 pixels tall, with the same link written out under it", async () => {
        const { document } = await renderEmail(sample());
        const links = [...document.querySelectorAll("a")].filter(
            (a) => a.getAttribute("href") === LINK,
        );
        expect(links.map((a) => a.textContent)).toEqual(["Confirm my email", LINK]);
        expect(document.body.textContent).toContain(
            "Button not working? Paste this link into your browser:",
        );
        // React Email sets the label's own line at 120% of the font size, so the
        // height is the vertical padding plus that line: it must reach 44 pixels.
        const style = links[0]!.getAttribute("style")!;
        const px = (property: string) =>
            Number(new RegExp(`${property}:\\s*(\\d+(?:\\.\\d+)?)px`).exec(style)![1]);
        const label = links[0]!.querySelector("span[style*='line-height:120%']");
        expect(label).not.toBeNull();
        expect(
            px("padding-top") + px("padding-bottom") + px("font-size") * 1.2,
        ).toBeGreaterThanOrEqual(44);
    });
});

describe("footers", () => {
    it("signs account emails with the site", async () => {
        const { document } = await renderEmail(sample());
        expect(document.body.textContent).toContain("Sent by AnalyticsTrend · analyticstrend.com");
        expect(
            [...document.querySelectorAll("a")].some(
                (a) => a.getAttribute("href") === "https://analyticstrend.com",
            ),
        ).toBe(true);
    });

    it("says why a notice came, with a way to turn it off and to choose", async () => {
        const { document } = await renderEmail(
            sample(
                <NoticeFooter
                    because="you turned on the weekly report for Acme"
                    unsubscribe="https://app.test/unsubscribe/t"
                    preferences="https://app.test/account/notifications"
                />,
            ),
        );
        expect(document.body.textContent).toContain(
            "You get this because you turned on the weekly report for Acme.",
        );
        const byText = Object.fromEntries(
            [...document.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]),
        );
        expect(byText["Turn it off"]).toBe("https://app.test/unsubscribe/t");
        expect(byText["Choose your emails"]).toBe("https://app.test/account/notifications");
    });
});

// An email is written in its recipient's language, the
// frame included, and says so to the mail app and its screen reader.
describe("the frame in another language", () => {
    const de = translator("de", "mail");

    it("is a German document with the German frame, linking to the German site", async () => {
        const { document } = await renderEmail(
            <Layout locale="de" title="Titel" preview="Vorschau" footer={<SentBy />}>
                <ActionButton href={LINK}>Los</ActionButton>
            </Layout>,
        );
        expect(document.documentElement.getAttribute("lang")).toBe("de");
        const text = document.body.textContent!;
        expect(text).toContain(de("frame.buttonNotWorking"));
        expect(text).toContain(`${de("frame.sentBy")} · analyticstrend.com`);
        expect(text).not.toContain("Sent by");
        expect(text).not.toContain("Button not working");
        expect(
            [...document.querySelectorAll("a")].some(
                (a) => a.getAttribute("href") === "https://analyticstrend.com/de",
            ),
        ).toBe(true);
    });

    it("says why a notice came in German", async () => {
        const { document } = await renderEmail(
            <Layout
                locale="de"
                title="Titel"
                preview="Vorschau"
                footer={
                    <NoticeFooter
                        because="Sie den Wochenbericht eingeschaltet haben"
                        unsubscribe="u"
                        preferences="p"
                    />
                }
            >
                <Paragraph>Text</Paragraph>
            </Layout>,
        );
        const text = document.body.textContent!;
        expect(text).toContain(
            de("frame.because", { because: "Sie den Wochenbericht eingeschaltet haben" }),
        );
        expect(text).toContain(de("frame.turnOff"));
        expect(text).toContain(de("frame.chooseEmails"));
        expect(text).not.toContain("You get this");
    });
});
