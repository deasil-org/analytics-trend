FROM node:24.22.3-alpine AS base
WORKDIR /app
RUN corepack enable
ENV CI=true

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
RUN pnpm --filter docs build

# The docs are static files, so the runtime is a file server rather than Node.
# Caddy rather than nginx because this droplet already runs Caddy at the edge
# and one web server to reason about is better than two.
FROM caddy:2-alpine AS runner
COPY --from=build /app/apps/docs/.vitepress/dist /srv
COPY apps/docs/Caddyfile /etc/caddy/Caddyfile
EXPOSE 8080
