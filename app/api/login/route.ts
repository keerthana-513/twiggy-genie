import { checkPassword, createToken, sessionCookie } from "@/lib/auth";
import { query } from "@/lib/db";
import { fail, readBody } from "@/lib/http";
import { credentials } from "@/lib/schemas";

export async function POST(req: Request) {
  const { data, error } = await readBody(req, credentials);
  if (error) return error;

  const [user] = await query<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE email = $1",
    [data.email],
  );
  // Same message for both cases, so nobody can find out which emails exist.
  if (!user || !(await checkPassword(data.password, user.password_hash))) {
    return fail(401, "Wrong email or password");
  }

  const token = await createToken(user.id);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(token) } });
}
