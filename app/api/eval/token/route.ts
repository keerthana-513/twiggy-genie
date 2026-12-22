import { randomUUID } from "node:crypto";
import { createToken } from "@/lib/auth";
import { query } from "@/lib/db";
import { readBody } from "@/lib/http";
import { evalUser } from "@/lib/schemas";

// Test contract: makes a fresh user and returns a bearer token for it.
export async function POST(req: Request) {
  const { data, error } = await readBody(req, evalUser);
  if (error) return error;

  // "!" is not a valid password hash, so nobody can log in as this user.
  const [user] = await query<{ id: number }>(
    `INSERT INTO users (email, password_hash, city, diet, allergens, budget)
     VALUES ($1, '!', $2, $3, $4, $5) RETURNING id`,
    [`eval-${randomUUID()}@eval.local`, data.city, data.diet, data.allergens, data.budget],
  );
  return Response.json({ token: await createToken(user.id) });
}
