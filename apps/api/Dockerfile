# Debian-based (glibc), not alpine (musl): sodium-native, a transitive
# dependency of @fastify/secure-session, ships no musl prebuild and fails to
# load at runtime with ADDON_NOT_FOUND.
FROM node:24.22.3-slim AS base
WORKDIR /app
# Prisma's engine detection shells out to `openssl` to pick the right query
# engine; node:24-slim ships no openssl binary, so without this Prisma guesses
# and warns that it may have guessed wrong rather than detecting libssl.
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
# pnpm's dependency-consistency check wants to confirm interactively before
# purging node_modules. There is no TTY in a Docker build, so without this it
# aborts with ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY.
ENV CI=true

# Built with the repo root as context (see docker-compose.yml) so pnpm can see
# the workspace lockfile — a pnpm workspace cannot be installed from one app's
# subdirectory alone. Every workspace manifest has to be copied before the
# install, or pnpm refuses the frozen lockfile as out of date.
FROM base AS deps
# deasil-components is installed from its public git repository, at the commit
# pnpm-lock.yaml pins, so the install needs git. It is in this stage only, so
# the image that runs has no git.
RUN apt-get update -y && apt-get install -y git && rm -rf /var/lib/apt/lists/*
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/docs/package.json apps/docs/package.json
COPY packages/mailer/package.json packages/mailer/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
# prisma.config.ts reads DATABASE_URL just to load, and `generate` never
# connects, so a placeholder is correct here. The real value arrives from
# docker-compose.yml at container runtime, not from this build-only layer.
ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN pnpm --filter api exec prisma generate
RUN pnpm --filter api build
# The DB-IP city database, baked into the image rather than downloaded at
# runtime: the collector must not make an outbound call per request, and a
# container that reached for the network on boot would fail closed on a bad
# day. Tolerated if it fails — the collector runs without it and simply stores
# no location, which is better than an unbuildable image because a third party
# is down.
RUN node apps/api/scripts/fetch-geoip.mjs || echo "Continuing without the location database."

# The referrer datasets, baked in for the same reasons and tolerated the same
# way. Without them the collector still accepts everything; it reports sources
# as bare hostnames and filters no referrer spam.
RUN node apps/api/scripts/fetch-referrers.mjs || echo "Continuing without the referrer datasets."

FROM base AS runner
ENV NODE_ENV=production
# From `build`, not `deps`: `prisma generate` writes the real client into
# @prisma/client's own directory inside node_modules. Copying from `deps`
# ships a stub that fails at runtime with "does not provide an export named
# 'PrismaClient'".
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
# The mailer workspace package: node_modules/@analytics-trend/mailer is a link
# to this folder, so the folder has to exist here, with its own dependencies
# and the build that its package.json points the runtime at.
COPY --from=build /app/packages/mailer/package.json ./packages/mailer/package.json
COPY --from=build /app/packages/mailer/node_modules ./packages/mailer/node_modules
COPY --from=build /app/packages/mailer/dist ./packages/mailer/dist
COPY --from=build /app/apps/api/data ./apps/api/data
# Carried so an operator can refresh the location database in a running
# container: node scripts/fetch-geoip.mjs
COPY --from=build /app/apps/api/scripts ./apps/api/scripts
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY --from=build /app/apps/api/prisma.config.ts ./apps/api/prisma.config.ts
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
WORKDIR /app/apps/api
EXPOSE 8000
# `migrate deploy`, not `migrate dev`: applies pending migrations
# non-interactively and never creates new ones, so it is safe on every start.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/index.js"]
