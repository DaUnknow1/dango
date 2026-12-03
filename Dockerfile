# syntax=docker/dockerfile:1

# ---------- build ----------
FROM node:24-alpine AS build
RUN npm install -g pnpm@11.27.0
WORKDIR /app

# install with the lockfile first so the dependency layer is cached
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY client/package.json ./client/
COPY server/package.json ./server/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

# the server bundle keeps got-scraping external: install just the runtime deps
RUN mkdir -p /runtime && cp server/package.json /runtime/ \
  && cd /runtime && npm install --omit=dev --no-audit --no-fund

# ---------- runtime ----------
FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    XDG_DATA_HOME=/data

WORKDIR /app
RUN apk add --no-cache tini && mkdir -p /data

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/client/dist ./client/dist
COPY --from=build /runtime/node_modules ./server/node_modules

VOLUME ["/data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "--max-old-space-size=256", "server/dist/server.js"]
