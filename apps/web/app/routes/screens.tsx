import { metaT, type MetaArgs } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { privateMeta } from "../lib/seo.ts";
import { viewsLoader } from "../lib/views.server.ts";
import { PagesView } from "./pages.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionScreens"));
}

/**
 * An app's screens: the most viewed, and the screen each day
 * began on, as a website's Pages has Top pages and Entry pages.
 */
type PagesProps = Parameters<typeof PagesView>[0];
// Omit over each of the two views, so a top view and an entry view stay apart.
type Distributed<T> = T extends unknown ? Omit<T, "subject"> : never;

export function ScreensView(props: Distributed<PagesProps>) {
    return <PagesView {...props} subject="screens" />;
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    return viewsLoader("screens", request, params.projectId);
}

export default function ScreensRoute() {
    return <PagesView {...useLoaderData<typeof loader>()} />;
}
