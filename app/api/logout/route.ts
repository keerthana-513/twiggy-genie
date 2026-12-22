import { deleteToken, sessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  await deleteToken(req);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie("", 0) } });
}
