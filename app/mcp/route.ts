import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { getUser } from "@/lib/auth";
import { fail } from "@/lib/http";
import { createMcpServer } from "@/lib/mcp";

export async function POST(req: Request) {
  // Only a bearer token works here, never the browser cookie.
  const user = req.headers.get("authorization")?.startsWith("Bearer ") ? await getUser(req) : null;
  if (!user) return fail(401, "Send a valid bearer token");

  // Stateless: no session is kept between requests, which suits Vercel.
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await createMcpServer(user).connect(transport);
  return transport.handleRequest(req);
}
