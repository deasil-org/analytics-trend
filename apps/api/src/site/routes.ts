import { readFileSync } from "node:fs";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { requestLocale, t } from "../i18n/locale.ts";
import { brandInfo, logoFile } from "./brand.ts";
import { siteInfo } from "./site.ts";

export async function siteRoutes(app: FastifyInstance) {
    // The brand is read once, at start, so a bad setting is logged once.
    const brand = brandInfo(process.env, (message) => app.log.warn(message));

    // Public: the sign-in page needs it before anyone is signed in. A minute of
    // caching is plenty, since it changes only when the server restarts.
    app.get("/api/site", async (_request, reply) => {
        reply.header("cache-control", "public, max-age=60");
        return { ...siteInfo(process.env, brand), plugins: app.plugins.siteFeatures() };
    });

    // The host's logo files, when the settings name files rather than addresses.
    // An SVG from this origin could carry a script, so it is sent as an image
    // that may run and load nothing.
    // Read once, at start, as the brand is: the route serves what the start
    // checked, and no request waits on the disk.
    const logo = (setting: "BRAND_LOGO" | "BRAND_LOGO_DARK") => {
        const file = brand ? logoFile(process.env[setting]) : null;
        const found = file ? { type: file.type, bytes: readFileSync(file.file) } : null;
        return async (request: FastifyRequest, reply: FastifyReply) => {
            if (!found)
                return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
            return reply
                .header("content-type", found.type)
                .header("cache-control", "public, max-age=300")
                .header("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'")
                .header("x-content-type-options", "nosniff")
                .send(found.bytes);
        };
    };
    app.get("/api/brand/logo", logo("BRAND_LOGO"));
    app.get("/api/brand/logo-dark", logo("BRAND_LOGO_DARK"));
}
