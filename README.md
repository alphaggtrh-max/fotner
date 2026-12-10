# Fotners MCP

A private, centralized Model Context Protocol server for your applications.

## Included in v0.1

- Remote MCP over Streamable HTTP at `/api/mcp`
- Bearer-token authentication (fail-closed when no token is configured)
- Read-only tools for GitHub, Vercel, Gumroad, Stocktwits and configured app health checks
- Configurable adapters for WealthDashboard, TradingGH, APEX and a private home-server endpoint
- Structured audit logging (no secrets or request bodies logged)
- Explicit allow-listed tools; no arbitrary URL fetch or shell execution

## Setup

1. Copy `.env.example` to `.env` and set a long random `MCP_ACCESS_TOKEN`.
2. Add only the integration credentials you want to enable.
3. Run `npm install && npm run dev`.
4. MCP endpoint: `http://localhost:3000/api/mcp`.

For Vercel, import this repository and set the environment variables in Project Settings. Deploy the production branch. Configure your MCP client with the deployed `/api/mcp` URL and the bearer token.

## Security

- All MCP requests require a bearer token.
- Tools are read-only in this first release. No deploy, write, delete, trade or financial transaction tool is exposed.
- Secrets are read only from environment variables and are never returned by tools.
- Home-server integration must use a private HTTPS/Tailscale endpoint and an API token. Do not port-forward OMV/Jellyfin admin interfaces.
- Add separate per-client tokens, scopes, rate limiting and a durable audit database before enabling write actions.

## Current limitations

App adapters only call explicitly configured API endpoints. They do not bypass application login pages or scrape private browser data. WealthDashboard, TradingGH and APEX need dedicated server-side API routes/tokens before their data tools can return application records. Until then, their health tools only verify configured endpoints.
