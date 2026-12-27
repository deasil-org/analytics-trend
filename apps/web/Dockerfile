FROM node:24.22.3-alpine AS base
WORKDIR /app
RUN corepack enable
# No TTY in a Docker build to answer pnpm's consistency-check prompt, so
# without this it aborts with ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY.
ENV CI=true

# Built with the repo root as context so pnpm can see the workspace lockfile.
# Every workspace manifest is copied before the install, or pnpm rejects the
# frozen lockfile as out of date.
FROM base AS deps
# deasil-components is installed from its public git repository, at the commit
# pnpm-lock.yaml pins, so the install needs git. It is in this stage only, so
# the image that runs has no git.
RUN apk add --no-cache git
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/docs/package.json apps/docs/package.json
COPY packages/mailer/package.json packages/mailer/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm --filter web build

FROM base AS runner
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=build /app/apps/web/build ./apps/web/build
COPY --from=build /app/apps/web/package.json ./apps/web/package.json
COPY --from=build /app/apps/web/server.ts ./apps/web/server.ts
COPY --from=build /app/apps/web/app/lib/url.ts ./apps/web/app/lib/url.ts
COPY --from=build /app/apps/web/app/lib/body-limit.server.ts ./apps/web/app/lib/body-limit.server.ts
WORKDIR /app/apps/web
EXPOSE 3000
# Node 24 strips TypeScript type syntax natively, so server.ts runs directly.
# It imports app/lib/url.ts, which is why that one source file is copied
# above: it holds the X-Forwarded-Proto handling, without which every form
# submission behind the proxy fails React Router's CSRF check with a 400.
CMD ["node", "server.ts"]
