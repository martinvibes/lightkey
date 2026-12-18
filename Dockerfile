# The whole LightKey demo in one container: three Fiber nodes (issuer, hub,
# agent) on CKB testnet and the web app. Used by Railway; see deploy/README.md.

FROM node:22-bookworm-slim AS build
WORKDIR /srv/lightkey/app
ENV NEXT_TELEMETRY_DISABLED=1
COPY app/package.json app/package-lock.json ./
RUN npm ci
COPY app/ ./
RUN npm run build

FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends bash ca-certificates curl openssl python3 tini \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /srv/lightkey

# The Fiber node binary, checked against the release checksum.
COPY fiber/scripts fiber/scripts
RUN fiber/scripts/fetch-fnn.sh

COPY --from=build /srv/lightkey/app app
COPY deploy/railway deploy/railway

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    LIGHTKEY_STATE_DIR=/data
EXPOSE 3000
ENTRYPOINT ["tini", "-s", "--", "/srv/lightkey/deploy/railway/entrypoint.sh"]
