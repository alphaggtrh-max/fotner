import { z } from "zod";

type AppName = "wealthdashboard" | "tradinggh" | "apex" | "homeserver";
const appConfig: Record<AppName, { url?: string; token?: string }> = {
  wealthdashboard: { url: process.env.WEALTHDASHBOARD_MCP_ENDPOINT, token: process.env.WEALTHDASHBOARD_API_TOKEN },
  tradinggh: { url: process.env.TRADINGGH_MCP_ENDPOINT, token: process.env.TRADINGGH_API_TOKEN },
  apex: { url: process.env.APEX_MCP_ENDPOINT, token: process.env.APEX_API_TOKEN },
  homeserver: { url: process.env.HOMESERVER_MCP_ENDPOINT, token: process.env.HOMESERVER_API_TOKEN },
};

export const appNameSchema = z.enum(["wealthdashboard", "tradinggh", "apex", "homeserver"]);

export async function getAppStatus(app: AppName) {
  const config = appConfig[app];
  if (!config.url) return { app, configured: false, reachable: false, message: "No dedicated MCP endpoint configured yet." };
  try {
    const response = await fetch(config.url, {
      method: "GET",
      headers: config.token ? { Authorization: `Bearer ${config.token}`, Accept: "application/json" } : { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    return { app, configured: true, reachable: response.ok, status: response.status };
  } catch {
    return { app, configured: true, reachable: false, message: "Endpoint could not be reached. Check URL, TLS and network access." };
  }
}

export async function getAppData(app: AppName) {
  const config = appConfig[app];
  if (!config.url) throw new Error(`${app} is not configured. Set its *_MCP_ENDPOINT environment variable.`);
  const response = await fetch(config.url, {
    method: "GET",
    headers: config.token ? { Authorization: `Bearer ${config.token}`, Accept: "application/json" } : { Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  if (!response.ok) throw new Error(`${app} endpoint returned HTTP ${response.status}`);
  const type = response.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw new Error(`${app} endpoint did not return JSON`);
  return response.json();
}

async function requestJson(url: string, token: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  if (!response.ok) throw new Error(`Upstream service returned HTTP ${response.status}`);
  return response.json();
}

export async function githubRepositories() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not configured");
  const data = await requestJson("https://api.github.com/user/repos?sort=updated&per_page=30", token, {
    headers: { "X-GitHub-Api-Version": "2022-11-28" },
  });
  return Array.isArray(data) ? data.map((r: any) => ({
    name: r.full_name, private: r.private, default_branch: r.default_branch,
    updated_at: r.updated_at, html_url: r.html_url, description: r.description,
  })) : data;
}

export async function vercelDeployments(project?: string) {
  const token = process.env.VERCEL_TOKEN;
  if (!token) throw new Error("VERCEL_TOKEN is not configured");
  const query = new URLSearchParams({ limit: "20", ...(project ? { projectId: project } : {}) });
  if (process.env.VERCEL_TEAM_ID) query.set("teamId", process.env.VERCEL_TEAM_ID);
  const data: any = await requestJson(`https://api.vercel.com/v6/deployments?${query}`, token);
  return (data.deployments || []).map((d: any) => ({
    name: d.name, url: d.url ? `https://${d.url}` : null, state: d.state,
    target: d.target, created: d.created, meta: d.meta ? { githubCommitRef: d.meta.githubCommitRef, githubCommitMessage: d.meta.githubCommitMessage } : undefined,
  }));
}

export async function gumroadProducts() {
  const token = process.env.GUMROAD_ACCESS_TOKEN;
  if (!token) throw new Error("GUMROAD_ACCESS_TOKEN is not configured");
  return requestJson("https://api.gumroad.com/v2/products", token);
}

export async function gumroadSales() {
  const token = process.env.GUMROAD_ACCESS_TOKEN;
  if (!token) throw new Error("GUMROAD_ACCESS_TOKEN is not configured");
  const url = new URL("https://api.gumroad.com/v2/sales");
  url.searchParams.set("access_token", token);
  return requestJson(url.toString(), token);
}

export async function stocktwitsTrending() {
  const url = "https://api.stocktwits.com/api/2/trending/symbols.json";
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000), redirect: "error" });
  if (!response.ok) throw new Error(`Stocktwits returned HTTP ${response.status}`);
  const data: any = await response.json();
  return (data.symbols || []).slice(0, 25).map((s: any) => ({ symbol: s.symbol, title: s.title, exchange: s.exchange, watchlist_count: s.watchlist_count }));
}
