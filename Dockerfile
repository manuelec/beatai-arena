# Minimal zero-dependency stdio MCP image for Glama introspection and local container runs.
FROM node:22-alpine

WORKDIR /app
COPY package.json ./
COPY dist/cli.mjs ./dist/cli.mjs

USER node
ENTRYPOINT ["node", "/app/dist/cli.mjs", "--stdio"]
