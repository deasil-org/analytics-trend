import type { Config } from "@react-router/dev/config";

// SSR rather than a single-page app: the marketing pages in phase 4 need to be
// crawlable, and the dashboard behind auth costs nothing extra to render on
// the server once the machinery exists.
export default { ssr: true } satisfies Config;
