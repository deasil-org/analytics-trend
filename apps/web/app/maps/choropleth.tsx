import { useLocale, useT } from "../i18n/react.tsx";
import { CustomProjection } from "@visx/geo";
import {
    geoAlbersUsa,
    geoBounds,
    geoConicConformal,
    geoNaturalEarth1,
    geoPath,
    type ExtendedFeature,
    type GeoProjection,
} from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ChartFrame } from "../charts/chart-frame.tsx";
import { Button } from "deasil-components";
import { shareText } from "../charts/states.ts";
import { formatNumber } from "../lib/dashboard.ts";
import { bandLabel, bandOf, bandsFor } from "./bands.ts";
import type { Shape } from "./shapes.ts";
import "./maps.css";

// Drawn in a fixed viewBox and scaled to the panel, as the charts are.
const WIDTH = 640;
const EXTENT_PAD = 4;

export type MapView = { kind: "world" } | { kind: "country"; code: string };
/** One row of the table below the map, in the table's order: what the map shades and links. */
export type MapRow = { key: string; label: string; count: number; href: string };

type Loaded =
    | { state: "loading" }
    | { state: "failed" }
    | { state: "ready"; shapes: Shape[] | null };

/**
 * Visitors per country or region, shaded in up to five bands. The shapes load after the page does; a shaded shape links where
 * its table row does. By keyboard the map is one stop: the arrow keys move
 * between shaded shapes in the table's order, Enter follows the active one,
 * and a status line names it.
 */
function MapPanel({
    title,
    unit,
    view,
    load,
    rows,
    denominator,
    highlight,
    head,
}: {
    title: string;
    unit: string;
    view: MapView;
    load: () => Promise<Shape[] | null>;
    rows: MapRow[];
    denominator: number;
    /** A region filter's name: outlined when nothing else is active. */
    highlight?: string;
    head?: React.ReactNode;
}) {
    const locale = useLocale();
    const td = useT("dashboard");
    const tr = useT("reports");
    const navigate = useNavigate();
    const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
    const [attempt, setAttempt] = useState(0);
    const [active, setActive] = useState<string | null>(null);
    // Set while a pointer is pressed, so a mouse click focusing the map does
    // not jump to the first country as arriving by keyboard does.
    const pointing = useRef(false);

    // Loaded once per view: a page may build `load` afresh on every render, so
    // the newest one is read through a ref and only the view (or a retry)
    // starts a load.
    const loadRef = useRef(load);
    loadRef.current = load;
    const viewKey = view.kind === "world" ? "world" : view.code;
    useEffect(() => {
        let current = true;
        setLoaded({ state: "loading" });
        loadRef.current().then(
            (shapes) => current && setLoaded({ state: "ready", shapes }),
            () => current && setLoaded({ state: "failed" }),
        );
        return () => {
            current = false;
        };
    }, [viewKey, attempt]);

    const shapes = loaded.state === "ready" ? loaded.shapes : null;
    const keys = useMemo(() => new Set((shapes ?? []).map((shape) => shape.key)), [shapes]);
    const counted = rows.filter((row) => row.count > 0);
    const drawn = counted.filter((row) => keys.has(row.key));
    const byKey = new Map(drawn.map((row) => [row.key, row]));
    const bands = bandsFor(counted.map((row) => row.count));
    const height = view.kind === "world" ? 330 : 400;

    // The way back ("← World") stays in every state, so a slow or failed load
    // never strands someone on a country.
    const headRow = head ? <div className="map-head">{head}</div> : null;

    if (loaded.state === "loading") {
        return (
            <ChartFrame title={title}>
                {headRow}
                <div
                    className="map-skeleton ui-skeleton-bar"
                    role="status"
                    style={{ aspectRatio: `${WIDTH} / ${height}` }}
                >
                    <span className="visually-hidden">{tr("mapLoading")}</span>
                </div>
            </ChartFrame>
        );
    }
    if (loaded.state === "failed") {
        return (
            <ChartFrame title={title}>
                {headRow}
                <div className="chart-error" role="alert">
                    <p>{tr("mapFailed")}</p>
                    <Button variant="outlined" onPress={() => setAttempt((n) => n + 1)}>
                        {td("tryAgain")}
                    </Button>
                </div>
            </ChartFrame>
        );
    }
    if (!shapes) return null;

    const collection: FeatureCollection = {
        type: "FeatureCollection",
        features: shapes.map((shape) => shape.feature),
    };
    const extent: [[number, number], [number, number]] = [
        [EXTENT_PAD, EXTENT_PAD],
        [WIDTH - EXTENT_PAD, height - EXTENT_PAD],
    ];
    const shown = active ?? (highlight && byKey.has(highlight) ? highlight : null);
    const activeRow = active ? byKey.get(active) : undefined;
    // Every counted place, drawn or not: a site whose visitors are all in
    // places too small to draw still has visitors.
    const top = counted[0];
    const summary = top
        ? tr("mapSummary", {
              title,
              places: tr(view.kind === "world" ? "mapCountries" : "mapRegions", {
                  count: counted.length,
              }),
              top: top.label,
              count: formatNumber(top.count, locale),
          })
        : tr("mapEmpty", { title, unit });

    function step(direction: 1 | -1) {
        if (drawn.length === 0) return;
        const at = drawn.findIndex((row) => row.key === active);
        const next = at < 0 ? 0 : Math.min(drawn.length - 1, Math.max(0, at + direction));
        setActive(drawn[next]!.key);
    }

    const paths = ({ features }: { features: { path: string | null }[] }) =>
        features.map(({ path }, index) => {
            const key = shapes[index]!.key;
            const row = byKey.get(key);
            const band = row ? bandOf(bands, row.count) : null;
            return (
                <path
                    key={key}
                    d={path ?? ""}
                    data-shape={key}
                    className={`map-shape ${band ? `map-band-${band.index}` : "map-shape-none"}`}
                    data-key={row ? key : undefined}
                    data-active={shown === key || undefined}
                    onPointerEnter={row ? () => setActive(key) : undefined}
                    onPointerLeave={row ? () => setActive(null) : undefined}
                    onClick={row ? () => navigate(row.href) : undefined}
                />
            );
        });

    // The world in the Natural Earth projection; the United States in Albers USA,
    // with Alaska and Hawaii as insets; any other country in a conformal conic
    // turned to its central meridian, whose standard parallels sit a sixth of
    // the way in from each end of its
    // latitudes. The same function draws the shapes and places the tooltip.
    const project = (): GeoProjection => {
        if (view.kind === "world") return geoNaturalEarth1();
        if (view.code === "US") return geoAlbersUsa();
        const [[west, south], [east, north]] = geoBounds(collection);
        const span = north - south;
        // Turned to the country's own central meridian, so it is drawn upright; a
        // country crossing the antimeridian has its west edge east of its east.
        const centre =
            west <= east ? (west + east) / 2 : (((west + east + 360) / 2 + 180) % 360) - 180;
        return geoConicConformal()
            .rotate([-centre, 0])
            .parallels([south + span / 6, north - span / 6]);
    };
    const activeShape = active ? shapes.find((shape) => shape.key === active) : undefined;
    const tooltipX = activeShape
        ? geoPath(project().fitExtent(extent, collection)).centroid(activeShape.feature)[0]
        : 0;

    const map = (
        // d3 fits to any GeoJSON object; visx types the argument as one feature.
        <CustomProjection
            data={collection.features}
            projection={project}
            fitExtent={[extent, collection as unknown as ExtendedFeature]}
        >
            {paths}
        </CustomProjection>
    );

    const missing = counted.length - drawn.length;

    return (
        <ChartFrame title={title}>
            {headRow}
            <div className="map-plot">
                <svg
                    className="map-svg"
                    viewBox={`0 0 ${WIDTH} ${height}`}
                    role="img"
                    aria-label={summary}
                    tabIndex={0}
                    onPointerDown={() => (pointing.current = true)}
                    onPointerUp={() => (pointing.current = false)}
                    onFocus={() => {
                        if (pointing.current) return;
                        setActive((current) => current ?? drawn[0]?.key ?? null);
                    }}
                    onBlur={() => setActive(null)}
                    onKeyDown={(event) => {
                        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                            event.preventDefault();
                            step(1);
                        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                            event.preventDefault();
                            step(-1);
                        } else if (event.key === "Enter" && activeRow) {
                            event.preventDefault();
                            navigate(activeRow.href);
                        }
                    }}
                >
                    {map}
                </svg>
                {/* The active shape's figures, as the charts show theirs: the visible
            parts for the eye, one sentence for a screen reader. */}
                <div
                    className="chart-tooltip"
                    role="status"
                    data-open={activeRow ? true : undefined}
                    data-side={tooltipX > WIDTH / 2 ? "left" : "right"}
                    style={activeRow ? { left: `${(tooltipX / WIDTH) * 100}%` } : undefined}
                >
                    {activeRow ? (
                        <>
                            <p className="chart-tooltip-day" aria-hidden="true">
                                {activeRow.label}
                            </p>
                            <p className="chart-tooltip-value" aria-hidden="true">
                                {`${formatNumber(activeRow.count, locale)} ${unit} · ${shareText(activeRow.count, denominator, td)}`}
                            </p>
                            <span className="visually-hidden">
                                {`${activeRow.label}, ${formatNumber(activeRow.count, locale)} ${unit}, ${shareText(activeRow.count, denominator, td)}`}
                            </span>
                        </>
                    ) : null}
                </div>
            </div>
            {bands.length > 0 ? (
                <ul className="map-legend" aria-label={tr("mapLegend", { title })}>
                    {bands.map((band) => (
                        <li key={band.index}>
                            <span
                                className={`map-swatch map-swatch-${band.index}`}
                                aria-hidden="true"
                            />
                            {bandLabel(band, locale)}
                        </li>
                    ))}
                    <li>
                        <span className="map-swatch map-swatch-none" aria-hidden="true" />
                        {tr("mapNone")}
                    </li>
                </ul>
            ) : (
                <p className="map-note">{tr("mapNothing", { unit })}</p>
            )}
            {missing > 0 ? (
                <p className="map-note">
                    {tr(view.kind === "world" ? "mapCountriesMissing" : "mapRegionsMissing", {
                        count: missing,
                        unit,
                    })}
                </p>
            ) : null}
            <p className="map-credit">{tr("mapCredit")}</p>
        </ChartFrame>
    );
}

/**
 * The map, started afresh for each view: a click or Enter on the world
 * navigates to a country within the same page, and nothing of the world — its
 * shapes, the active country — may carry into the country's map.
 */
export function Choropleth(props: Parameters<typeof MapPanel>[0]) {
    return <MapPanel key={props.view.kind === "world" ? "world" : props.view.code} {...props} />;
}
