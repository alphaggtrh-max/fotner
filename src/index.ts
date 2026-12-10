import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer } from "./server.js";

const port = Number(process.env.PORT || 3000);
const token = process.env.MCP_ACCESS_TOKEN;

if (!token || token.length < 32) {
  throw new Error("MCP_ACCESS_TOKEN must be configured and contain at least 32 characters.");
}

function authorized(header?: string) {
  if (!header?.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(token!);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

const httpServer = createServer(async (req, res) => {
  if (req.url === "/health" && req.method === "GET") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ ok: true, service: "fotners-mcp" }));
    return;
  }
  if (req.url !== "/api/mcp") {
    res.writeHead(404).end("Not found");
    return;
  }
  if (!authorized(req.headers.authorization)) {
    res.writeHead(401, { "www-authenticate": "Bearer", "cache-control": "no-store" }).end("Unauthorized");
    return;
  }
  if (!["GET", "POST", "DELETE"].includes(req.method || "")) {
    res.writeHead(405, { Allow: "GET, POST, DELETE" }).end("Method not allowed");
    return;
  }
  try {
    const mcp = createMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await mcp.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error("MCP request failed", error instanceof Error ? error.message : "unknown error");
    if (!res.headersSent) res.writeHead(500).end("MCP request failed");
  }
});

httpServer.listen(port, () => console.info(`Fotners MCP listening on :${port}`));
