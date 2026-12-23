import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { User } from "./auth";
import { AppError } from "./http";
import { buildTools } from "./tools";

// A new server for each request, tied to one user.
export function createMcpServer(user: User) {
  const server = new McpServer({ name: "twiggy-genie", version: "1.0.0" });

  for (const [name, { run, ...config }] of Object.entries(buildTools(user))) {
    server.registerTool(name, config, async (args: unknown) => {
      try {
        // The SDK has already checked args against inputSchema.
        const data = (await run(args as never)) as Record<string, unknown>;
        return { structuredContent: data, content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      } catch (e) {
        if (!(e instanceof AppError)) console.error(e);
        const text = e instanceof AppError ? e.message : "Something went wrong";
        return { isError: true, content: [{ type: "text" as const, text }] };
      }
    });
  }
  return server;
}
