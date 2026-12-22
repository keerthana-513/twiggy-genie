import { getUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { fail, readBody } from "@/lib/http";
import { profile } from "@/lib/schemas";

export async function GET(req: Request) {
  const user = await getUser(req);
  return user ? Response.json(user) : fail(401, "Please log in");
}

export async function PUT(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  const { data, error } = await readBody(req, profile);
  if (error) return error;

  // user.id comes from the token, never from the request body.
  await query(
    "UPDATE users SET address=$1, city=$2, lat=$3, lng=$4, diet=$5, allergens=$6, budget=$7 WHERE id=$8",
    [data.address, data.city, data.lat, data.lng, data.diet, data.allergens, data.budget, user.id],
  );
  return Response.json({ ok: true });
}
