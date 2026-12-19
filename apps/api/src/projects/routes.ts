import { requestLocale, t, translateError } from "../i18n/locale.ts";
import { reportBody } from "../analytics/routes.ts";
import type { FastifyInstance } from "fastify";
import { authorizeCurrent, authorizeProject, visibleProjects } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { purgeProjectRollups } from "../accounts/purge.ts";
import { prisma } from "../db.ts";
import { generateWriteKey } from "../provision.ts";
import { createProject, MAX_NAME_LENGTH } from "./change.ts";
import { allowOrigin, parseList, readOrigins } from "./origins.ts";
import { parseUninstallPage, readUninstallPage } from "./uninstall-page.ts";
import { parseStorage, readStorage } from "./storage.ts";

// Every route here goes through accounts/access.ts, which checks the caller's
// membership of the project's account rather than trusting an id from the
// URL. A write key is a credential that authorises writes to a customer's
// data, so one customer reading or rotating another's would be the most
// serious defect this product could ship.

export async function projectRoutes(app: FastifyInstance) {
    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.get("/api/projects", async (request, reply) => {
            const access = await authorizeCurrent(
                request.session.get("userId") as string,
                request.session.get("accountId"),
                "read",
            );
            if (!access.ok)
                return reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });

            return prisma.project.findMany({
                where: visibleProjects(access.account, request.session.get("userId") as string),
                select: { id: true, name: true, kind: true, writeKey: true, createdAt: true },
                orderBy: { createdAt: "asc" },
            });
        });

        guarded.post("/api/projects", async (request, reply) => {
            // Authorize before reading the body: someone without access learns
            // nothing, not even the validation rules.
            const access = await authorizeCurrent(
                request.session.get("userId") as string,
                request.session.get("accountId"),
                "write",
            );
            if (!access.ok)
                return reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });

            const result = await createProject(access.account.id, request.body, {
                userId: request.session.get("userId") as string,
                role: access.account.role,
            });
            return reply.code(result.status).send(reportBody(requestLocale(request), result));
        });

        guarded.post<{ Params: { id: string } }>(
            "/api/projects/:id/rotate-key",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "write",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const writeKey = generateWriteKey();
                await prisma.project.update({
                    where: { id: access.project.id },
                    data: { writeKey },
                });
                return reply.send({ writeKey });
            },
        );

        // A project's name is the customer's own label: the same rule as creating one, and nothing else changes.
        guarded.patch<{ Params: { id: string } }>("/api/projects/:id", async (request, reply) => {
            const access = await authorizeProject(
                request.session.get("userId") as string,
                request.params.id,
                "write",
            );
            if (!access.ok)
                return reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });

            const body = (request.body ?? {}) as { name?: unknown };
            const name = typeof body.name === "string" ? body.name.trim() : "";
            if (!name || name.length > MAX_NAME_LENGTH) {
                return reply.code(400).send({
                    error: t(requestLocale(request), "nameRequired", { max: MAX_NAME_LENGTH }),
                });
            }

            const project = await prisma.project.update({
                where: { id: access.project.id },
                data: { name },
                select: { id: true, name: true, kind: true, createdAt: true },
            });
            return reply.send({ project });
        });

        // Who may send this project events. Every
        // member reads it, so a reader sees why events were turned away; changing
        // it is for the roles that may change the project.
        guarded.get<{ Params: { id: string } }>(
            "/api/projects/:id/origins",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "read",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                return readOrigins(access.project.id);
            },
        );

        guarded.put<{ Params: { id: string } }>(
            "/api/projects/:id/origins",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "write",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const body = (request.body ?? {}) as Record<string, unknown>;
                const project = await prisma.project.findUniqueOrThrow({
                    where: { id: access.project.id },
                    select: { kind: true },
                });
                const parsed = parseList(project.kind, body.allowedOrigins);
                if (!parsed.ok)
                    return reply
                        .code(400)
                        .send({ error: translateError(requestLocale(request), parsed) });

                await prisma.project.update({
                    where: { id: access.project.id },
                    data: {
                        allowedOrigins: parsed.allowedOrigins,
                        allowAnyFirefoxSafari: body.allowAnyFirefoxSafari !== false,
                    },
                });
                return readOrigins(access.project.id);
            },
        );

        // The page a browser opens after the extension is removed. Every member
        // reads it; changing it is for the roles that may change the project.
        guarded.get<{ Params: { id: string } }>(
            "/api/projects/:id/uninstall-page",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "read",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                return readUninstallPage(access.project.id);
            },
        );

        guarded.put<{ Params: { id: string } }>(
            "/api/projects/:id/uninstall-page",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "write",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const body = (request.body ?? {}) as Record<string, unknown>;
                const project = await prisma.project.findUniqueOrThrow({
                    where: { id: access.project.id },
                    select: { kind: true },
                });
                const parsed = parseUninstallPage(project.kind, body.uninstallPage);
                if (!parsed.ok)
                    return reply
                        .code(400)
                        .send({ error: translateError(requestLocale(request), parsed) });

                await prisma.project.update({
                    where: { id: access.project.id },
                    data: { uninstallPage: parsed.uninstallPage },
                });
                return readUninstallPage(access.project.id);
            },
        );

        // A website's Storage setting. Every member reads it, with whether the
        // site's snippet disagrees; changing it is for the roles that may change
        // the project.
        guarded.get<{ Params: { id: string } }>(
            "/api/projects/:id/storage",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "read",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                return readStorage(access.project.id);
            },
        );

        guarded.put<{ Params: { id: string } }>(
            "/api/projects/:id/storage",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "write",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const body = (request.body ?? {}) as Record<string, unknown>;
                const project = await prisma.project.findUniqueOrThrow({
                    where: { id: access.project.id },
                    select: { kind: true },
                });
                const parsed = parseStorage(project.kind, body.storage);
                if (!parsed.ok)
                    return reply
                        .code(400)
                        .send({ error: translateError(requestLocale(request), parsed) });

                // The timestamps start again, so the warnings speak of the
                // snippet as it is under the new setting.
                await prisma.project.update({
                    where: { id: access.project.id },
                    data: { storage: parsed.storage, storedIdSeenAt: null, missingIdSeenAt: null },
                });
                return readStorage(access.project.id);
            },
        );

        guarded.post<{ Params: { id: string } }>(
            "/api/projects/:id/origins/allow",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "write",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const result = await allowOrigin(
                    access.project.id,
                    (request.body as Record<string, unknown> | undefined)?.origin,
                );
                if (!result.ok)
                    return reply
                        .code(400)
                        .send({ error: translateError(requestLocale(request), result) });
                return readOrigins(access.project.id);
            },
        );

        guarded.delete<{ Params: { id: string } }>("/api/projects/:id", async (request, reply) => {
            const access = await authorizeProject(
                request.session.get("userId") as string,
                request.params.id,
                "admin",
            );
            if (!access.ok)
                return reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });

            await prisma.project.delete({ where: { id: access.project.id } });

            // Events cascade from the foreign key; the rollups do not, because they
            // carry a bare projectId column. Without this the settings screen's
            // promise that deleting a project removes "its totals" is simply untrue,
            // and the rows survive in a table nothing will ever read again.
            await purgeProjectRollups([access.project.id]);
            return reply.code(204).send();
        });
    });
}
