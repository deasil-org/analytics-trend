import { Badge, LinkButton } from "deasil-components";
import { useLocale, useT } from "../i18n/react.tsx";
import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import {
    formatNumber,
    kindLabel,
    peopleWord,
    projectHealth,
    projectHref,
    type ProjectSummary,
} from "../lib/dashboard.ts";
import { Icon } from "deasil-components/icons";
import { ChevronRight } from "lucide-react";
import "../styles/dashboard-pages.css";

// The trend is drawn in a box of this shape and stretched to the card's width,
// so the line runs edge to edge at any card size; the stroke keeps its width
// however far it is stretched.
const WIDTH = 240;
const HEIGHT = 40;

// The card's own trend line, wider than the table-cell Sparkline: the card has
// the room, and a fortnight reads better across it. The numbers are beside it,
// so it is hidden from assistive technology like the Sparkline.
function ProjectTrend({ label, points }: { label: string; points: number[] }) {
    if (points.length === 0) return null;
    const x = scaleLinear({ domain: [0, Math.max(1, points.length - 1)], range: [0, WIDTH] });
    const y = scaleLinear({ domain: [0, Math.max(1, ...points)], range: [HEIGHT - 2, 2] });
    return (
        <svg
            className="project-trend"
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
            data-testid={label}
        >
            <line
                className="project-trend-base"
                x1={0}
                x2={WIDTH}
                y1={HEIGHT - 1}
                y2={HEIGHT - 1}
            />
            <LinePath<number> data={points} x={(_, index) => x(index)} y={(value) => y(value)} />
        </svg>
    );
}

/**
 * One project on the projects home: its kind, its health in words, its last
 * seven days and a fortnight's trend, so "is everything working?" is answered
 * before any click. The whole card opens the project through its one link's
 * stretched hit area; a project still waiting for its first event also offers
 * Finish setup, its own click target above that area.
 */
export function ProjectCard({ project, now }: { project: ProjectSummary; now: string }) {
    const t = useT("dashboard");
    const tp = useT("projects");
    const locale = useLocale();
    const health = projectHealth(project, now, t);
    return (
        <li className="project-card" data-state={health.state}>
            <div className="project-card-head">
                <h2>
                    <a href={projectHref(project.id)} className="stretched">
                        {project.name}
                    </a>
                </h2>
                <Badge tone="accent">{kindLabel(project.kind, t)}</Badge>
            </div>

            <p className="health" data-state={health.state}>
                {health.label}
            </p>

            <dl className="project-card-stats">
                <div>
                    <dt>{peopleWord(project.kind, t, true)}</dt>
                    <dd className="numeric">{formatNumber(project.visitors7d, locale)}</dd>
                </div>
                <div>
                    <dt>{tp("events")}</dt>
                    <dd className="numeric">{formatNumber(project.events7d, locale)}</dd>
                </div>
                <div className="project-card-trend">
                    <dt>{tp("trend14")}</dt>
                    <dd>
                        <ProjectTrend
                            label={tp("trendOf", { name: project.name })}
                            points={project.series.map((point) => point.count)}
                        />
                    </dd>
                </div>
            </dl>

            {health.state === "waiting" ? (
                <LinkButton
                    variant="outlined"
                    className="project-card-cta"
                    href={projectHref(project.id, "setup")}
                >
                    {tp("finishSetup")}
                    <Icon icon={ChevronRight} size="sm" />
                </LinkButton>
            ) : null}
        </li>
    );
}
