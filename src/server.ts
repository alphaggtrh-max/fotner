import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { appNameSchema, getAppData, getAppStatus, githubRepositories, vercelDeployments, gumroadProducts, gumroadSales, stocktwitsTrending } from "./integrations.js";

function audit(tool: string, outcome: "success" | "error", started: number) {
  // Never log arguments, credentials, or returned financial/customer data.
  console.info(JSON.stringify({ type: "mcp_audit", tool, outcome, duration_ms: Date.now() - started, at: new Date().toISOString() }));
}

function register<T extends Record<string, z.ZodTypeAny>>(
  server: McpServer, name: string, description: string, schema: T, handler: (args: z.infer<z.ZodObject<T>>) => Promise<unknown>,
) {
  server.tool(name, description, schema, async (args) => {
    const started = Date.now();
    try {
      const result = await handler(args as z.infer<z.ZodObject<T>>);
      audit(name, "success", started);
      return { content: [{ type: "text", text: JSON.stringify(result) }] };
    } catch (error) {
      audit(name, "error", started);
      return { isError: true, content: [{ type: "text", text: error instanceof Error ? error.message : "Tool failed" }] };
    }
  });
}

export function createMcpServer() {
  const server = new McpServer({ name: "fotners-mcp", version: "0.1.0" });

  register(server, "fotners_list_integrations", "List available application connectors and whether each has an endpoint configured.", {}, async () => {
    const apps = ["wealthdashboard", "tradinggh", "apex", "homeserver"] as const;
    return Promise.all(apps.map(getAppStatus));
  });

  register(server, "fotners_check_app", "Check whether one configured application endpoint is reachable.", { app: appNameSchema }, async ({ app }) => getAppStatus(app));

  register(server, "fotners_get_app_data", "Fetch JSON from the explicitly configured, read-only MCP endpoint for one of your applications.", { app: appNameSchema }, async ({ app }) => getAppData(app));

  register(server, "github_list_my_repositories", "List your latest updated GitHub repositories (read-only).", {}, async () => githubRepositories());

  register(server, "vercel_list_deployments", "List recent Vercel deployments. Optionally filter by a Vercel project ID.", { project: z.string().optional() }, async ({ project }) => vercelDeployments(project));

  register(server, "gumroad_list_products", "List products from your connected Gumroad creator account (read-only).", {}, async () => gumroadProducts());

  register(server, "gumroad_list_sales", "List sales from your connected Gumroad creator account (read-only).", {}, async () => gumroadSales());

  register(server, "stocktwits_get_trending_symbols", "Get currently trending Stocktwits symbols when the public endpoint is available.", {}, async () => stocktwitsTrending());

  return server;
}
