import { createToken, hashPassword, sessionCookie } from "@/lib/auth";
import { query } from "@/lib/db";
import { fail, readBody } from "@/lib/http";
import { credentials } from "@/lib/schemas";

export async function POST(req: Request) {
  const { data, error } = await readBody(req, credentials);
  if (error) return error;

  const rows = await query<{ id: number }>(
    "INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id",
    [data.email, await hashPassword(data.password)],
  );
  if (!rows[0]) return fail(409, "This email already has an account");

  const token = await createToken(rows[0].id);
  return Response.json({ ok: true }, { status: 201, headers: { "Set-Cookie": sessionCookie(token) } });
}
