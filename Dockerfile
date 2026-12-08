# Runs the moosetracker-mcp stdio bridge. It forwards MCP JSON-RPC over stdio to the
# hosted Moose Tracker server (https://mcp.moosetracker.app/mcp). No secrets, no build step,
# no dependencies. Optional: MOOSETRACKER_MCP_URL points it at another MCP URL.
FROM node:22-alpine
WORKDIR /app
COPY packages/moosetracker-mcp/package.json packages/moosetracker-mcp/LICENSE packages/moosetracker-mcp/README.md ./
COPY packages/moosetracker-mcp/bin ./bin
COPY LICENSE NOTICE /licenses/
ENV NODE_ENV=production
USER node
ENTRYPOINT ["node", "/app/bin/moosetracker-mcp.js"]
