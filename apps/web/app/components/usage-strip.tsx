import { LinkButton } from "deasil-components";
import { useLocale, useT } from "../i18n/react.tsx";
import { eventsOf } from "../../../api/src/plans/plans.ts";
import { count, type AccountUsage, planLabel } from "../lib/usage.ts";
import { Icon } from "deasil-components/icons";
import { ChevronRight } from "lucide-react";
import "../styles/dashboard-pages.css";

/**
 * The account's month in one line at the foot of the projects home: the plan,
 * the events counted so far, and the way to Plan and usage for the rest. A
 * paid plan's events are measured against what it includes; a trial has no
 * limit, so it has no bar to fill.
 */
export function UsageStrip({ usage }: { usage: AccountUsage }) {
    const t = useT("dashboard");
    const locale = useLocale();
    const limit = eventsOf(usage.plan);
    const name = planLabel(usage.plan, t);
    return (
        <section className="usage-strip" aria-label={t("usageThisMonth")}>
            <span className="usage-strip-icon" aria-hidden="true">
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                >
                    <path d="M9 1.5 3 9h4.5L7 14.5 13 7H8.5L9 1.5Z" />
                </svg>
            </span>
            <div className="usage-strip-text">
                <p className="usage-strip-title">
                    {t("usageStripTitle", { plan: name, count: count(usage.events, locale) })}
                </p>
                <p className="usage-strip-note">
                    {limit === null
                        ? t("freeTrialNoLimit")
                        : t("planIncludes", { plan: name, count: count(limit, locale) })}
                </p>
            </div>
            {limit === null ? null : (
                // The bar runs to the plan's events, as far as the strip needs: the
                // pause point is on Plan and usage.
                <meter
                    className="usage-strip-meter"
                    aria-label={t("eventsThisMonth")}
                    min={0}
                    max={limit}
                    low={limit * 0.8}
                    high={limit}
                    optimum={0}
                    value={Math.min(usage.events, limit)}
                    aria-valuenow={usage.events}
                />
            )}
            <LinkButton variant="outlined" href="/account/usage" className="usage-strip-link">
                {t("accountUsage")}
                <Icon icon={ChevronRight} size="sm" />
            </LinkButton>
        </section>
    );
}
