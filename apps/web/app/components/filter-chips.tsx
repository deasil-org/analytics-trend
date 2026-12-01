import { Link, Tag, TagGroup } from "deasil-components";
import { useNavigate } from "react-router";
import { useT } from "../i18n/react.tsx";
import {
    dimensionLabel,
    filterLabel,
    removeFilter,
    valueLabel,
    withScope,
    type FilterDimension,
    type Scope,
    type ExtraParams,
} from "../lib/scope.ts";

/** The same page without one filter: where removing that filter goes. */
export function withoutFilter(
    scope: Scope,
    dimension: FilterDimension,
    path: string,
    extra?: ExtraParams,
): string {
    return withScope(path, removeFilter(scope, dimension), extra);
}

/**
 * The filters in force, one tag each in the library's TagGroup, in dimension
 * order. Removing one opens the same page without it, which needs
 * the page's script; "Clear filters" is a link to the page without any, so
 * clearing works before the script has loaded.
 */
export function FilterChips({
    scope,
    path,
    extra,
    kind,
}: {
    scope: Scope;
    path: string;
    extra?: ExtraParams;
    kind?: string;
}) {
    const t = useT("dashboard");
    const navigate = useNavigate();
    if (scope.filters.length === 0) return null;

    return (
        <div className="filter-chips">
            <TagGroup
                label={t("filters")}
                hideLabel
                onRemove={(keys) => {
                    const [dimension] = [...keys];
                    if (dimension !== undefined)
                        void navigate(
                            withoutFilter(scope, String(dimension) as FilterDimension, path, extra),
                        );
                }}
            >
                {scope.filters.map((filter) => (
                    <Tag
                        key={filter.dimension}
                        id={filter.dimension}
                        textValue={filterLabel(filter, t, kind)}
                    >
                        {dimensionLabel(filter.dimension, t, kind)} · {valueLabel(filter, t)}
                    </Tag>
                ))}
            </TagGroup>
            <Link
                href={withScope(path, { ...scope, filters: [] }, extra)}
                className="filter-chips-clear"
            >
                {t("clearFilters")}
            </Link>
        </div>
    );
}
