# The calls service. mediasoup builds its media worker here on Linux (prebuilt when available).
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pip build-essential ca-certificates \
  && rm -rf /var/lib/apt/lists/* && corepack enable
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/calls/package.json apps/calls/
RUN pnpm install --frozen-lockfile --filter @ilera/calls
COPY apps/calls apps/calls
WORKDIR /repo/apps/calls
USER node
EXPOSE 4443
CMD ["node", "--experimental-strip-types", "--no-warnings=ExperimentalWarning", "src/server.ts"]
