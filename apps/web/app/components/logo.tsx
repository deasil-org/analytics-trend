import "./logo.css";

/**
 * AnalyticsTrend's mark: three points rising and growing, with no line joining
 * them. The rise is the trend; the missing line is the product, because the
 * points are never joined into a person. Circles rather than bars because three
 * circles stay legible at 16px, where a bar chart's gaps close up into a block.
 *
 * Coloured by --brand and --on-brand, so it follows the theme. With the
 * wordmark beside it, the mark is decoration and the word names it; alone, the
 * mark is an image named AnalyticsTrend.
 */
export function Logo({
    wordmark = false,
    size = 24,
    label = "AnalyticsTrend",
}: {
    wordmark?: boolean;
    size?: number;
    label?: string;
}) {
    const mark = (
        <svg
            className="logo-mark"
            width={size}
            height={size}
            viewBox="0 0 32 32"
            {...(wordmark ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
        >
            <rect width="32" height="32" rx="7" fill="var(--brand)" />
            <circle cx="8.5" cy="23" r="2.5" fill="var(--on-brand)" />
            <circle cx="16" cy="17" r="3.4" fill="var(--on-brand)" />
            <circle cx="24" cy="10.2" r="4.5" fill="var(--on-brand)" />
        </svg>
    );

    if (!wordmark) return mark;
    return (
        <span className="logo">
            {mark}
            <span className="logo-word">AnalyticsTrend</span>
        </span>
    );
}
