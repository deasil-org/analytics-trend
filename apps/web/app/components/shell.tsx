import { PluginBanners, usePlugins, type WebPlugin } from "../lib/plugins.tsx";
import { useEffect } from "react";
import { Form } from "react-router";
import { storeLanguage } from "../i18n/landing.ts";
import { localizePath, type Locale } from "../i18n/locales.ts";
import {
    useLanguageSource,
    useLocale,
    useT,
    type Translator,
    useLocalePath,
} from "../i18n/react.tsx";
import { eventsOf, pauseAt } from "../../../api/src/plans/plans.ts";
import {
    atLeast,
    projectHealth,
    projectHref,
    SECTIONS,
    type AccountContext,
    type ProjectSummary,
    type Section,
} from "../lib/dashboard.ts";
import { DemoProvider } from "../lib/demo.tsx";
import { setInDemo } from "../lib/demo-pass.ts";
import { DEFAULT_SCOPE, withScope, type Scope } from "../lib/scope.ts";
import { DOCS_URL } from "../lib/seo.ts";
import { writtenDay } from "../lib/billing.ts";
import { count, resumesOn, planLabel } from "../lib/usage.ts";
import { Button, Drawer, Menu, MenuItem } from "deasil-components";
import { Icon } from "deasil-components/icons";
import { ChevronDown, Menu as MenuIcon } from "lucide-react";
import { LanguageSelect } from "./language-select.tsx";
import { BrandLogo, PoweredBy } from "./brand-logo.tsx";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import { AccountSwitcher } from "./account-switcher.tsx";
import { AdminNav, type AdminPage } from "./admin-nav.tsx";
import { AccountIcon, SectionIcon, type AccountGlyph } from "./nav-icons.tsx";
import { ThemeToggle } from "./theme-toggle.tsx";
import "../styles/dashboard.css";

// Where the page sits in the dashboard. Absent on account-level pages (the
// projects home, a new project, the operator screen), which highlight their
// own sidebar entry instead.
// The page open, and the range and filters it shows, which every section link
// carries so moving between pages keeps them.
export type Current = { project: ProjectSummary; section: Section; scope?: Scope };

// A plug-in's account page is named by the plug-in (lib/plugins.tsx).
export type AccountPage =
    | (string & {})
    | "projects"
    | "new-project"
    | "admin"
    | "account-members"
    | "account-domains"
    | "account-general"
    | "account-usage"
    | "account-billing"
    | "account-notifications"
    | "account-tokens";

function Brand() {
    return (
        <a className="brand sidebar-brand" href="/projects">
            <BrandLogo />
        </a>
    );
}

// The account's own pages, in the sidebar when no project is open. Billing
// and Domains are the admins'; Access tokens are an Admin's, and anyone's once an Admin allows
// them.
function accountLinks(
    me: AccountContext["me"],
    t: Translator<"dashboard">,
    page?: AccountPage,
    hosted = true,
    plugins: readonly WebPlugin[] = [],
) {
    const admin = atLeast(me.account.role, "admin");
    const links: {
        href: string;
        label: string;
        glyph: AccountGlyph;
        page: AccountPage;
        show: boolean;
    }[] = [
        {
            href: "/account",
            label: t("accountGeneral"),
            glyph: "general",
            page: "account-general",
            show: true,
        },
        {
            href: "/account/usage",
            label: t(hosted ? "accountUsage" : "accountUsageOnly"),
            glyph: "usage",
            page: "account-usage",
            show: true,
        },
        {
            href: "/account/billing",
            label: t("accountBilling"),
            glyph: "billing",
            page: "account-billing",
            show: admin && hosted,
        },
        {
            href: "/account/members",
            label: t("accountMembers"),
            glyph: "members",
            page: "account-members",
            show: true,
        },
        {
            href: "/account/notifications",
            label: t("accountNotifications"),
            glyph: "notifications",
            page: "account-notifications",
            show: true,
        },
        {
            href: "/account/tokens",
            label: t("accountTokens"),
            glyph: "tokens",
            page: "account-tokens",
            show: me.account.tokensAllowed,
        },
        {
            href: "/account/domains",
            label: t("accountDomains"),
            glyph: "domains",
            page: "account-domains",
            show: admin,
        },
        // The plug-ins' pages, after the core's.
        ...plugins.flatMap(({ accountMenu }) =>
            (accountMenu ?? []).map((item) => ({
                href: item.href,
                label: item.label[t.locale],
                glyph: item.glyph,
                page: item.page,
                show: !item.adminOnly || admin,
            })),
        ),
    ];
    return links
        .filter((link) => link.show)
        .map((link) => ({ ...link, current: page === link.page }));
}

/**
 * Everything the sidebar holds, top to bottom: the account, the project
 * switcher, then where you are (the open project's pages, or the account's
 * pages when no project is open, never both), and who is signed in. The same
 * content opens as a drawer on a phone.
 */
function SidebarContent({
    context,
    current,
    page,
    operatorPage,
}: {
    context: AccountContext;
    current?: Current;
    page?: AccountPage;
    operatorPage?: AdminPage;
}) {
    const tc = useT("common");
    const localePath = useLocalePath();
    const t = useT("dashboard");
    const { me, projects, now } = context;
    const site = useSite();
    const plugins = usePlugins();
    const legal = isSelfHosted(site)
        ? site.terms
        : { terms: localePath("/terms"), privacy: localePath("/privacy") };
    const open = current?.project;
    // Setup and Settings hold a write key and controls: not in the demo.
    const sections = open
        ? SECTIONS.filter(
              (item) =>
                  (!item.webOnly || open.kind === "web") &&
                  (!item.appOnly || open.kind === "app") &&
                  (!item.needsVersions || open.hasVersions) &&
                  !(context.demo && (item.section === "setup" || item.section === "settings")),
          )
        : [];
    const isProjectItem = (item: (typeof SECTIONS)[number]) =>
        item.section === "setup" || item.section === "settings";
    const sectionLink = (item: (typeof SECTIONS)[number]) =>
        open && current ? (
            <li key={item.section}>
                <a
                    href={withScope(
                        projectHref(open.id, item.section),
                        current.scope ?? DEFAULT_SCOPE,
                    )}
                    aria-current={current.section === item.section ? "page" : undefined}
                >
                    <SectionIcon section={item.section} />
                    {t(item.label)}
                </a>
            </li>
        ) : null;
    const projectItems = sections.filter(isProjectItem);

    return (
        <div className="sidebar-body">
            {/* The demo has no account to switch: it is three made-up projects. */}
            {context.demo ? null : <AccountSwitcher me={me} />}

            {/* Every project is one press away, with its health written beside its
          name: colour is never the only signal. The switcher is a menu of
          links, because choosing a project is navigating to it; all projects
          and a new one end the same menu rather than a row of their own. */}
            <nav aria-label={t("projects")} className="sidebar-projects">
                <Menu
                    label={t("projects")}
                    trigger={
                        <Button
                            variant="outlined"
                            className="project-switcher"
                            aria-label={
                                open
                                    ? t("projectSwitcher", { name: open.name })
                                    : t("projectSwitcherNone")
                            }
                        >
                            <span className="project-switcher-label">{t("project")}</span>
                            <span className="project-switcher-name">
                                {/* The open project's health as a dot, for the eye; the words
                    are in the menu beside every project, and in the header. */}
                                {open ? (
                                    <span
                                        aria-hidden="true"
                                        className="health-dot"
                                        data-state={projectHealth(open, now, t).state}
                                    />
                                ) : null}
                                <span className="project-switcher-text">
                                    {open?.name ?? t("chooseProject")}
                                </span>
                            </span>
                            <Icon
                                icon={ChevronDown}
                                size="sm"
                                className="project-switcher-chevron"
                            />
                        </Button>
                    }
                >
                    {projects.map((project) => (
                        <MenuItem
                            key={project.id}
                            id={project.id}
                            label={project.name}
                            description={projectHealth(project, now, t).label}
                            href={projectHref(project.id)}
                        />
                    ))}
                    {context.demo ? null : (
                        <MenuItem id="all-projects" label={t("allProjects")} href="/projects" />
                    )}
                    {/* Only for a role that can create one. The API refuses a reader
              anyway; offering the item would just end in that. */}
                    {!context.demo && atLeast(me.account.role, "write") ? (
                        <MenuItem id="new-project" label={t("newProject")} href="/projects/new" />
                    ) : null}
                </Menu>
            </nav>

            {open ? (
                <nav aria-label={t("project")}>
                    {/* The switcher above names the project, and its header says its
              health, so the nav goes straight to its pages. Two groups, so the reports read as one set and the project's own
              setup and settings as another. Each list carries its
              group's name; the visible heading is for the eye. */}
                    <p className="sidebar-group" aria-hidden="true">
                        {t("reports")}
                    </p>
                    <ul className="sidebar-list" aria-label={t("reports")}>
                        {sections.filter((item) => !isProjectItem(item)).map(sectionLink)}
                    </ul>
                    {projectItems.length > 0 ? (
                        <>
                            <p className="sidebar-group" aria-hidden="true">
                                {t("project")}
                            </p>
                            <ul className="sidebar-list" aria-label={t("project")}>
                                {projectItems.map(sectionLink)}
                            </ul>
                        </>
                    ) : null}
                </nav>
            ) : null}

            {/* Outside a project, the account's own pages take the project's place. */}
            {open || context.demo || page === "admin" ? null : (
                <nav aria-label={t("account")}>
                    <p className="sidebar-group" aria-hidden="true">
                        {t("account")}
                    </p>
                    <ul className="sidebar-list">
                        {accountLinks(me, t, page, !isSelfHosted(site), plugins).map((link) => (
                            <li key={link.href}>
                                <a
                                    href={link.href}
                                    aria-current={link.current ? "page" : undefined}
                                >
                                    <AccountIcon glyph={link.glyph} />
                                    {link.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}

            {/* On an operator page, every operator page; elsewhere, one link to them. */}
            {me.isOperator && page === "admin" ? (
                <AdminNav current={operatorPage} pendingDomains={me.pendingDomains} />
            ) : null}

            <div className="sidebar-foot">
                <ul className="sidebar-foot-links">
                    <li>
                        <a href={DOCS_URL}>{t("documentation")}</a>
                    </li>
                    {/* A self-hosted copy's terms are its host's, if it set any. */}
                    {legal ? (
                        <>
                            <li>
                                <a href={legal.terms}>{tc("terms")}</a>
                            </li>
                            <li>
                                <a href={legal.privacy}>{tc("privacy")}</a>
                            </li>
                        </>
                    ) : null}
                </ul>
                <PoweredBy />
                {/* Only English for now: shown, and visibly disabled.
            In the demo, which has nobody signed in, the theme sits beside it
            on the same row (mobile design, app-07). */}
                <div className="sidebar-actions">
                    <LanguageSelect placement="sidebar" />
                    {context.demo ? <ThemeToggle variant="icon" /> : null}
                </div>
                {/* Who is signed in, opening what belongs to them: a disclosure, so it
            needs no script. Which account is on screen is the switcher's job,
            at the top. */}
                {context.demo ? null : (
                    <details className="you-menu">
                        <summary>
                            {/* The address's first letter, as a face for the row; the
                  address itself follows, so the letter is decoration. */}
                            <span aria-hidden="true" className="you-avatar">
                                {me.email.slice(0, 1).toUpperCase()}
                            </span>
                            {/* One line, cut short if it must; the whole address is in the
                  text a screen reader reads, and shows on hover. */}
                            <span className="you-menu-email" title={me.email}>
                                {me.email}
                            </span>
                            <Icon icon={ChevronDown} size="sm" className="you-menu-chevron" />
                        </summary>
                        <div className="you-menu-body">
                            {me.isOperator && page !== "admin" ? (
                                <a
                                    className="you-menu-operator"
                                    href={me.pendingDomains ? "/admin/domains" : "/admin"}
                                >
                                    {/* Nothing is emailed yet, so the waiting count is how an
                      operator learns there is a domain to review. */}
                                    {me.pendingDomains
                                        ? t("operatorAdminWaiting", { count: me.pendingDomains })
                                        : t("operatorAdmin")}
                                </a>
                            ) : null}
                            <ThemeToggle />
                            {/* A POST, not a link: signing out changes state, and a GET would
                  let any page that embeds the URL sign someone out. */}
                            <Form method="post" action="/logout">
                                <button type="submit" className="button-quiet you-menu-item">
                                    {t("signOut")}
                                </button>
                            </Form>
                        </div>
                    </details>
                )}
            </div>
        </div>
    );
}

// On every demo page: the figures are made up, and the next step is a real
// account.
function DemoBanner() {
    const t = useT("dashboard");
    const localePath = useLocalePath();
    return (
        <section className="notice notice-demo" aria-label={t("demo")}>
            <p>{t("demoBanner")}</p>
            <a className="button button-primary" href={localePath("/signup")}>
                {t("signUpFree")}
            </a>
        </section>
    );
}

// Until the address is confirmed, inviting people is the one thing a login
// cannot do. Said on every screen, because the email that fixes it is easy to
// miss. It is the only place that says so: the Members
// page and the page that invites someone offer no invitation until then.
function ConfirmEmailNotice({ email }: { email: string }) {
    const t = useT("dashboard");
    return (
        <div className="notice" role="status">
            <p>
                {t.rich(
                    "confirmEmail",
                    { email },
                    { strong: (chunks) => <strong>{chunks}</strong> },
                )}
            </p>
            <Form method="post" action="/confirm-email">
                <button type="submit" className="button-quiet">
                    {t("sendNewLink")}
                </button>
            </Form>
        </div>
    );
}

// Over the plan's events, or paused. For admins and
// Write members, the people who can act on it; a Read member sees none.
export function UsageBanner({ me }: { me: AccountContext["me"] }) {
    const t = useT("dashboard");
    const locale = useLocale();
    const usage = me.usage;
    if (!usage || usage.state === "ok" || !atLeast(me.account.role, "write")) return null;
    const limit = eventsOf(usage.plan);
    const until = resumesOn(new Date(), locale);
    return (
        <div className="notice" role="status" aria-label={t("usage")}>
            <p>
                {usage.state === "paused"
                    ? t("usagePaused", {
                          account: me.account.name,
                          until,
                          pauseAt: count(pauseAt(usage.plan), locale),
                      })
                    : t("usageOver", {
                          account: me.account.name,
                          limit: count(limit ?? 0, locale),
                          plan: planLabel(usage.plan, t),
                          pauseAt: count(pauseAt(usage.plan), locale),
                          until,
                      })}
            </p>
            <a className="button-quiet" href="/account/usage">
                {t("accountUsage")}
            </a>
        </div>
    );
}

// An account with no plan, or a payment that did not go through, for admins and Write members, the people who can act on it.
export function BillingBanner({ me }: { me: AccountContext["me"] }) {
    const t = useT("dashboard");
    const locale = useLocale();
    const billing = me.billing;
    if (!billing || !atLeast(me.account.role, "write")) return null;
    const name = me.account.name;
    let text: string | null = null;
    if (billing.pastDue) text = t("billingPastDue");
    else if (billing.stage === "grace")
        text = billing.until
            ? t("billingGrace", { account: name, day: writtenDay(billing.until, locale) })
            : t("billingGraceSoon", { account: name });
    else if (billing.stage === "stopped")
        text = billing.until
            ? t("billingStopped", { account: name, day: writtenDay(billing.until, locale) })
            : t("billingStoppedNoDay", { account: name });
    else if (billing.stage === "removed") text = t("billingRemoved", { account: name });
    if (!text) return null;
    return (
        <div className="notice" role="status" aria-label={t("billing")}>
            <p>{text}</p>
            {atLeast(me.account.role, "admin") ? (
                <a className="button-quiet" href="/account/billing">
                    {t("openBilling")}
                </a>
            ) : null}
        </div>
    );
}

// The demo under a language keeps its links in it.
// Every screen builds its links from projectHref, which knows no language,
// so the demo's are moved once they are on the page, and again whenever the
// page changes them: the demo is noindex and nofollow, and a visitor without
// script reads the first screen in their language and the rest in English.
// The language switcher's links already go where they mean to, each to its
// own language: moved, its English would be French, and the demo could not be
// switched back.
function useDemoLinks(active: boolean, locale: Locale) {
    useEffect(() => {
        if (!active || locale === "en") return;
        const move = () => {
            for (const link of document.querySelectorAll<HTMLAnchorElement>(
                'a[href^="/projects/"]:not(.ui-language-item), a[href="/demo"]:not(.ui-language-item)',
            )) {
                link.setAttribute("href", localizePath(link.getAttribute("href")!, locale));
            }
        };
        move();
        const observer = new MutationObserver(move);
        observer.observe(document.body, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ["href"],
        });
        return () => observer.disconnect();
    }, [active, locale]);
}

export function Shell({
    context,
    current,
    page,
    operatorPage,
    children,
}: {
    context: AccountContext;
    current?: Current;
    page?: AccountPage;
    // Which operator page is open, when page is "admin".
    operatorPage?: AdminPage;
    children: React.ReactNode;
}) {
    const tc = useT("common");
    // The login's language, copied into the browser's stored choice, so the
    // site's landing script and the docs follow the login on every device it
    // signs in on (one setting wins). Not the demo's,
    // whose language is its address's and nobody's setting.
    const locale = useLocale();
    const source = useLanguageSource();
    useEffect(() => {
        if (source === "login" && !context.demo) storeLanguage(locale);
    }, [locale, source, context.demo]);
    useDemoLinks(Boolean(context.demo) && source === "url", locale);
    // While a demo screen is on the page, its links and its data are given the
    // demo's pass (lib/demo-pass.ts). Anywhere else /projects/… is a member's
    // own project, and nothing of the pass touches it.
    useEffect(() => {
        setInDemo(Boolean(context.demo));
        return () => setInDemo(false);
    }, [context.demo]);
    return (
        <>
            {/* The first focusable element on every page, so a keyboard user is
          never made to tab through the whole navigation to reach the content
          they came for. Visually hidden until focused. */}
            <a className="skip-link" href="#content">
                {tc("skipToContent")}
            </a>
            <div className="app">
                {/* On a phone the sidebar is a drawer behind this bar's Menu button, so
            the page's own content is not pushed a screen down. */}
                <header className="topbar">
                    <Brand />
                    <Drawer
                        title={tc("menu")}
                        placement="start"
                        narrowPlacement="start"
                        trigger={
                            <Button variant="plain" className="topbar-menu" aria-label={tc("menu")}>
                                <Icon icon={MenuIcon} size="md" />
                            </Button>
                        }
                    >
                        <SidebarContent
                            context={context}
                            current={current}
                            page={page}
                            operatorPage={operatorPage}
                        />
                    </Drawer>
                </header>
                <aside className="sidebar">
                    <Brand />
                    <SidebarContent
                        context={context}
                        current={current}
                        page={page}
                        operatorPage={operatorPage}
                    />
                </aside>
                <main id="content" className="workspace">
                    {context.demo ? <DemoBanner /> : null}
                    {context.me.emailConfirmed ? null : (
                        <ConfirmEmailNotice email={context.me.email} />
                    )}
                    {context.demo ? null : <UsageBanner me={context.me} />}
                    {context.demo ? null : <BillingBanner me={context.me} />}
                    {context.demo ? null : <PluginBanners me={context.me} />}
                    <DemoProvider value={Boolean(context.demo)}>{children}</DemoProvider>
                </main>
            </div>
        </>
    );
}
