import { Radio } from "lucide-react";
import { isSelfHosted, useSite, type SiteInfo } from "../lib/site.tsx";
import { CodePanel, EmptyState, SegmentedLinks, Text } from "deasil-components";
import { useLocale, useT } from "../i18n/react.tsx";
import {
    projectHealth,
    projectHref,
    type ProjectKind,
    type ProjectSummary,
} from "../lib/dashboard.ts";
import {
    GTM_TEMPLATE,
    LISTED,
    PLATFORMS,
    PLATFORM_NAMES,
    WORDPRESS_RELEASE,
    type Platform,
} from "../lib/platforms.ts";
import { DOCS_URL, docsUrl } from "../lib/seo.ts";
import { useTrackEvent } from "../lib/page-views.ts";
import { scriptTag } from "../lib/script-tag.ts";
import { AppSetup } from "./app-setup.tsx";
import "../styles/dashboard-pages.css";

export type { ProjectKind };

// An app installs no package: it sends over HTTP (see AppSetup).
const PACKAGE: Record<Exclude<ProjectKind, "app">, string> = {
    web: "@analyticstrend/web",
    extension: "@analyticstrend/extension",
};

// The snippet is the first code a customer runs, so it is complete and
// copy-pasteable rather than a fragment they have to assemble. Getting this
// wrong costs a support conversation with every single signup.
// With an endpoint, a self-hosted copy's own address, which the SDK then sends to.
export function snippetFor(
    kind: Exclude<ProjectKind, "app">,
    writeKey: string,
    endpoint?: string | null,
    // A website's Storage setting: on keeps a random ID in the browser.
    storage = false,
): string {
    const sendTo = endpoint
        ? `
  endpoint: "${endpoint}",`
        : "";
    const keep = storage
        ? `
  storage: "on",`
        : "";
    if (kind === "extension") {
        return `import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "${writeKey}",${sendTo}
  uninstallTracking: true,
});

analytics.track("popup_opened");`;
    }

    return `import { init } from "@analyticstrend/web";

const analytics = ${
        endpoint || storage
            ? `init({
  writeKey: "${writeKey}",${sendTo}${keep}
})`
            : `init({ writeKey: "${writeKey}" })`
    };

analytics.track("page_view", { path: location.pathname });`;
}

// What an extension adds to its manifest: the one permission the SDK needs,
// and the Firefox data-collection block exactly as the Firefox guide gives
// it. Chrome ignores the Firefox block.
export const MANIFEST = `{
  "permissions": ["storage"],
  "browser_specific_settings": {
    "gecko": {
      "id": "your-extension@example.com",
      "strict_min_version": "140.0",
      "data_collection_permissions": {
        "required": ["none"],
        "optional": ["technicalAndInteraction", "locationInfo"]
      }
    }
  }
}`;

export type Install = "npm" | "script" | Platform;

// The website tabs, in the order Setup shows them.
export const INSTALLS: readonly Install[] = ["npm", "script", ...PLATFORMS];

// The plugins and the Webflow app send to analyticstrend.com, and have no
// setting for another address yet: a self-hosted copy does not offer them.
const SENDS_TO_US: readonly Install[] = ["wordpress", "gtm", "webflow"];

export function installsFor(site: SiteInfo): readonly Install[] {
    return isSelfHosted(site) ? INSTALLS.filter((each) => !SENDS_TO_US.includes(each)) : INSTALLS;
}

export function isInstall(value: string | null): value is Install {
    return INSTALLS.includes(value as Install);
}

function isPlatform(install: Install): install is Platform {
    return (PLATFORMS as readonly string[]).includes(install);
}

// One step's code on the code surface, with what it is in the header and its
// copy button beside it. A block wider than its card scrolls sideways, so
// CodePanel makes it a named region a keyboard can reach and scroll with the
// arrow keys; the note under it is the step's advice.
function CodeBlock({
    code,
    step,
    language,
    label,
    note,
    onCopied,
}: {
    code: string;
    step: string;
    language: string;
    label: string;
    note?: React.ReactNode;
    onCopied?: () => void;
}) {
    return (
        <CodePanel
            label={step}
            tabs={[{ id: "code", label: language, code, copyLabel: label, caption: note }]}
            onCopied={() => onCopied?.()}
        />
    );
}

// npm, the script tag or a platform, for a website: links rather than
// buttons, so each works without script and can be shared. Setup
// draws them in the Install panel's header, where the pill wraps on a phone.
export function InstallWith({
    install,
    tabHref,
}: {
    install: Install;
    tabHref: (install: Install) => string;
}) {
    const tp = useT("projects");
    const site = useSite();
    return (
        <SegmentedLinks
            aria-label={tp("installWith")}
            items={installsFor(site).map((each) => ({
                href: tabHref(each),
                label:
                    each === "npm"
                        ? tp("npmPackage")
                        : each === "script"
                          ? tp("scriptTag")
                          : PLATFORM_NAMES[each],
                current: install === each,
            }))}
        />
    );
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <li>
            <h3>{title}</h3>
            {children}
        </li>
    );
}

/**
 * Install, add the snippet, confirm it works: the whole path from a new
 * project to its first event, on one screen, with the project's own key
 * already filled in. The last step reports the live state, so the guide
 * doubles as the "did it work?" check.
 *
 * A website installs from npm or with a script tag. With `tabHref`, the page
 * offers the two as InstallWith's links and `install` picks the steps;
 * without it (the overview's first-run panel), the npm steps show with a link
 * to the script tag on Setup.
 */
export function SetupGuide({
    project,
    writeKey,
    now,
    install = "npm",
    tabHref,
    listed = LISTED,
}: {
    project: ProjectSummary;
    writeKey: string;
    now: string;
    install?: Install;
    tabHref?: (install: Install) => string;
    // Which platforms' stores list AnalyticsTrend: LISTED, unless a test says.
    listed?: Record<Platform, boolean>;
}) {
    const td = useT("dashboard");
    const tp = useT("projects");
    const locale = useLocale();
    const health = projectHealth(project, now, td);
    const track = useTrackEvent();
    const site = useSite();
    // A self-hosted copy's snippets send to it; a tab it does not offer is npm's.
    const endpoint = site.address;
    // The snippets carry the website's Storage setting, so a copy matches it.
    const storage = project.kind === "web" && project.storage === true;
    if (!installsFor(site).includes(install)) install = "npm";
    const web = project.kind === "web";
    const script = web && install === "script" && tabHref !== undefined;
    const platform = web && tabHref !== undefined && isPlatform(install) ? install : null;
    const guides = platform
        ? [
              {
                  label: tp("platformGuide", { platform: PLATFORM_NAMES[platform] }),
                  href: docsUrl(`guide/install-${platform}`, locale),
              },
          ]
        : web
          ? [
                {
                    label: tp("webGuide"),
                    href: `${DOCS_URL}guide/install-web${script ? "#without-a-build-step" : ""}`,
                },
            ]
          : [
                { label: tp("chromeGuide"), href: `${DOCS_URL}guide/install-chrome` },
                { label: tp("firefoxGuide"), href: `${DOCS_URL}guide/install-firefox` },
            ];
    const guideLinks = guides.map((guide, index) => (
        <span key={guide.href}>
            {index > 0 ? " · " : ""}
            <a href={guide.href}>{guide.label}</a>
        </span>
    ));

    // Narrowed for the package steps below; an app takes the other branch.
    const kind = project.kind === "app" ? "extension" : project.kind;
    const installStep = (
        <Step title={tp("installPackage")}>
            <CodeBlock
                step={tp("installPackage")}
                language="terminal"
                code={`npm install ${PACKAGE[kind]}`}
                label={tp("copyCommand")}
                onCopied={() =>
                    track("install_code_copied", { kind: project.kind, what: "command" })
                }
            />
        </Step>
    );

    const addTitle = web ? tp("addToSite") : tp("addToBackground");
    const addStep = (
        <Step title={addTitle}>
            <CodeBlock
                step={addTitle}
                language="JavaScript"
                code={snippetFor(kind, writeKey, endpoint, storage)}
                label={tp("copyCode")}
                onCopied={() => track("install_code_copied", { kind: project.kind, what: "code" })}
                note={
                    <p>
                        {web
                            ? tp.rich(
                                  "singlePageApp",
                                  {},
                                  { code: (chunks) => <code>{chunks}</code> },
                              )
                            : tp("callInitBackground")}{" "}
                        {guideLinks}
                    </p>
                }
            />
        </Step>
    );

    const checkStep = (
        <Step title={tp("checkItWorks")}>
            <p>
                {web
                    ? tp("loadAPage")
                    : project.kind === "app"
                      ? tp("runYourApp")
                      : tp("openExtension")}{" "}
                {tp("firstEventAppears")}
            </p>
            {/* Listening, until the first event arrives: the step reports the
          live state, so the guide doubles as the "did it work?" check. */}
            <div role="status" className="setup-listen" data-state={health.state}>
                <EmptyState
                    title={health.label}
                    icon={health.state === "waiting" ? Radio : undefined}
                    className={health.state === "waiting" ? "empty-waiting" : undefined}
                />
            </div>
        </Step>
    );

    // The project's key, to paste into a plugin, a tag or an app.
    const keyBlock = (step: string) => (
        <CodeBlock
            step={step}
            language={tp("writeKey")}
            code={writeKey}
            label={tp("copyKey")}
            onCopied={() => track("install_code_copied", { kind: project.kind, what: "key" })}
        />
    );
    const tagStep = (where: React.ReactNode) => (
        <Step title={tp("addTag")}>
            <CodeBlock
                step={tp("addTag")}
                language="HTML"
                code={scriptTag(writeKey, endpoint, storage)}
                label={tp("copyTag")}
                onCopied={() => track("install_code_copied", { kind: project.kind, what: "code" })}
                note={
                    <p>
                        {where} {guideLinks}
                    </p>
                }
            />
        </Step>
    );
    const link = (href: string) => (chunks: React.ReactNode) => <a href={href}>{chunks}</a>;

    let steps: React.ReactNode;
    if (platform === "wordpress") {
        steps = (
            <>
                <Step title={tp("installPlugin")}>
                    <p>
                        {listed.wordpress ? (
                            <>
                                {tp("wordpressFromStore")}{" "}
                                {tp.rich(
                                    "wordpressUploadInstead",
                                    {},
                                    { link: link(WORDPRESS_RELEASE) },
                                )}
                            </>
                        ) : (
                            tp.rich("wordpressUpload", {}, { link: link(WORDPRESS_RELEASE) })
                        )}
                    </p>
                </Step>
                <Step title={tp("pasteKey")}>
                    {keyBlock(tp("pasteKey"))}
                    <Text muted>
                        {tp("wordpressPasteKey")} {guideLinks}
                    </Text>
                </Step>
                {checkStep}
            </>
        );
    } else if (platform === "gtm") {
        steps = (
            <>
                <Step title={tp("addTemplate")}>
                    <p>
                        {listed.gtm ? (
                            <>
                                {tp("gtmFromGallery")}{" "}
                                {tp.rich("gtmImportInstead", {}, { link: link(GTM_TEMPLATE) })}
                            </>
                        ) : (
                            tp.rich("gtmImport", {}, { link: link(GTM_TEMPLATE) })
                        )}
                    </p>
                </Step>
                <Step title={tp("addGtmTag")}>
                    {keyBlock(tp("addGtmTag"))}
                    <Text muted>
                        {tp("gtmTag")} {guideLinks}
                    </Text>
                </Step>
                {checkStep}
            </>
        );
    } else if (platform === "webflow") {
        steps = (
            <>
                {/* Only the app, listed or not: Webflow's Marketplace rules have every
                    script on a site come through an app, never pasted by hand. */}
                <Step title={tp("addWebflowApp")}>
                    <p>{tp("webflowFromApp")}</p>
                    {keyBlock(tp("addWebflowApp"))}
                    <Text muted>
                        {tp("webflowPaidPlan")} {guideLinks}
                    </Text>
                </Step>
                <Step title={tp("publishSite")}>
                    <p>{tp("webflowPublish")}</p>
                </Step>
                {checkStep}
            </>
        );
    } else if (platform === "ghost") {
        steps = (
            <>
                {tagStep(tp("ghostHead"))}
                {checkStep}
            </>
        );
    } else if (project.kind === "app") {
        steps = (
            <>
                <Step title={tp("sendFromApp")}>
                    <AppSetup writeKey={writeKey} />
                    <Text muted>
                        {tp.rich("anyApp", {}, { code: (chunks) => <code>{chunks}</code> })}{" "}
                        <a href={`${DOCS_URL}guide/install-app`}>{tp("appGuide")}</a>
                    </Text>
                </Step>
                {checkStep}
            </>
        );
    } else if (script) {
        steps = (
            <>
                <Step title={tp("addTag")}>
                    <CodeBlock
                        step={tp("addTag")}
                        language="HTML"
                        code={scriptTag(writeKey, endpoint, storage)}
                        label={tp("copyTag")}
                        onCopied={() =>
                            track("install_code_copied", { kind: project.kind, what: "code" })
                        }
                        note={
                            <p>
                                {tp.rich(
                                    "inTheHead",
                                    { head: "<head>" },
                                    { code: (chunks) => <code>{chunks}</code> },
                                )}{" "}
                                {guideLinks}
                            </p>
                        }
                    />
                </Step>
                {checkStep}
            </>
        );
    } else if (web) {
        steps = (
            <>
                {installStep}
                {addStep}
                {checkStep}
            </>
        );
    } else {
        steps = (
            <>
                {installStep}
                <Step title={tp("declareManifest")}>
                    <CodeBlock
                        step={tp("declareManifest")}
                        language="manifest.json"
                        code={MANIFEST}
                        label={tp("copyManifest")}
                        onCopied={() =>
                            track("install_code_copied", { kind: project.kind, what: "code" })
                        }
                        note={
                            <p>
                                {tp.rich(
                                    "mergeManifest",
                                    {},
                                    { code: (chunks) => <code>{chunks}</code> },
                                )}
                            </p>
                        }
                    />
                </Step>
                {addStep}
                {checkStep}
            </>
        );
    }

    return (
        <>
            <ol className="setup-steps">{steps}</ol>
            {web && !tabHref ? (
                <p className="muted setup-alternative">
                    {tp("preferScript")}{" "}
                    <a href={`${projectHref(project.id, "setup")}?install=script`}>
                        {tp("useScript")}
                    </a>
                </p>
            ) : null}
            {web ? null : (
                <p className="muted setup-alternative">
                    {tp("usingFramework")} <a href={`${DOCS_URL}guide/install-wxt`}>WXT</a> ·{" "}
                    <a href={`${DOCS_URL}guide/install-plasmo`}>Plasmo</a> ·{" "}
                    <a href={`${DOCS_URL}guide/install-crxjs`}>CRXJS</a>
                </p>
            )}
        </>
    );
}
