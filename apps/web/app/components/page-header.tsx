import { PageHeader } from "deasil-components/views";
import { Badge, Breadcrumbs } from "deasil-components";
import { useT, useLocalePath } from "../i18n/react.tsx";
import { projectHealth, type ProjectSummary, kindLabel } from "../lib/dashboard.ts";
import type { ExtraParams, Scope, ScopeBounds } from "../lib/scope.ts";
import { FilterChips } from "./filter-chips.tsx";
import { RangePicker } from "./range-picker.tsx";

/**
 * The top of every project screen: where you are, what state the project is
 * in, and the controls that act on the whole page. The same block on every
 * screen, so moving between them never means re-finding the basics.
 *
 * With a scope it carries the range picker and the filters in force; `hideRange` keeps the filters on a page the range does not apply to.
 */
export function ProjectHeader({
    project,
    now,
    title,
    scope,
    bounds,
    path,
    extra,
    hideRange = false,
    timeZone,
    demo = false,
    children,
}: {
    project: ProjectSummary;
    now: string;
    title: string;
    scope?: Scope;
    bounds?: ScopeBounds;
    // This page's path, which every range and filter link keeps.
    path?: string;
    // This page's own choices, carried into every range and filter link.
    extra?: ExtraParams;
    hideRange?: boolean;
    // The account's zone. Report days are UTC whatever it is, and when it is
    // not UTC the header says so, or a late-evening event reads as a day early.
    timeZone?: string;
    // In the public demo, where the projects list is the demo itself.
    demo?: boolean;
    children?: React.ReactNode;
}) {
    const t = useT("dashboard");
    const localePath = useLocalePath();
    const health = projectHealth(project, now, t);
    const scoped = scope && bounds && path ? { scope, bounds, path } : null;

    return (
        <PageHeader
            className="project-header"
            breadcrumbs={
                <Breadcrumbs
                    items={[
                        {
                            label: demo ? t("demo") : t("projects"),
                            href: demo ? localePath("/demo") : "/projects",
                        },
                        { label: project.name, href: `/projects/${project.id}` },
                        { label: title },
                    ]}
                />
            }
            title={title}
            description={
                // The kind sits with the health rather than in the heading, so the
                // page's title is only its title.
                <div className="project-header-meta">
                    <Badge tone="accent">{kindLabel(project.kind, t)}</Badge>
                    <span className="health" data-state={health.state}>
                        {health.label}
                    </span>
                    {scoped ? (
                        <FilterChips
                            scope={scoped.scope}
                            path={scoped.path}
                            extra={extra}
                            kind={project.kind}
                        />
                    ) : null}
                </div>
            }
            actions={
                scoped || children ? (
                    <>
                        {/* The UTC hint sits under the days it qualifies, or alone where
                a page hides the range but still counts days. */}
                        {scoped ? (
                            <div className="range-with-hint">
                                {hideRange ? null : <RangePicker {...scoped} extra={extra} />}
                                {timeZone && timeZone !== "UTC" ? (
                                    <p className="range-hint">{t("daysInUtc")}</p>
                                ) : null}
                            </div>
                        ) : null}
                        {children}
                    </>
                ) : undefined
            }
        />
    );
}
