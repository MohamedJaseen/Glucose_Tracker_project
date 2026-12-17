FROM node:22-bookworm-slim AS dependencies

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY server/package.json ./server/package.json
COPY client/package.json ./client/package.json

RUN npm ci --omit=dev --workspace @sweety/server

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=5000

WORKDIR /app/server

COPY --from=dependencies /app/node_modules /app/node_modules
COPY --chown=node:node server/package.json ./package.json
COPY --chown=node:node server/db ./db
COPY --chown=node:node server/scripts ./scripts
COPY --chown=node:node server/src ./src

USER node

EXPOSE 5000

CMD ["node", "src/server.js"]
