FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/*

FROM base AS tools
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN DATABASE_URL=mysql://build:placeholder@127.0.0.1:3306/workflow_build npx --no-install prisma generate

FROM tools AS build
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATABASE_URL=mysql://build:placeholder@127.0.0.1:3306/workflow_build npm run build

FROM base AS web
RUN apt-get update && apt-get install -y --no-install-recommends default-mysql-client fonts-noto-core \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --chown=node:node --from=build /app/.next/standalone ./
COPY --chown=node:node --from=build /app/.next/static ./.next/static
COPY --chown=node:node --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
