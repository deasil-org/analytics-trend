import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import "./charts.css";

// A sparkline inside a table cell, where a full chart with its own caption and
// table toggle would be absurd repeated down thirty rows. The numbers are
// already in the row beside it, so this is decoration in the strict sense —
// which is exactly why it is hidden from assistive technology rather than
// given a label that would be read out thirty times.
const WIDTH = 60;
const HEIGHT = 20;

export function Sparkline({ label, points }: { label: string; points: number[] }) {
    if (points.length === 0) return null;

    const x = scaleLinear({ domain: [0, Math.max(1, points.length - 1)], range: [1, WIDTH - 1] });
    const y = scaleLinear({ domain: [0, Math.max(1, ...points)], range: [HEIGHT - 2, 2] });

    return (
        <svg
            className="sparkline"
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            width={WIDTH}
            height={HEIGHT}
            aria-hidden="true"
            focusable="false"
            data-testid={label}
        >
            <LinePath<number> data={points} x={(_, index) => x(index)} y={(value) => y(value)} />
        </svg>
    );
}
