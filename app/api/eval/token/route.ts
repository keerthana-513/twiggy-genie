import { randomUUID } from "node:crypto";
import { createToken } from "@/lib/auth";
import { restaurants } from "@/lib/catalog";
import { query } from "@/lib/db";
import { readBody } from "@/lib/http";
import { evalUser } from "@/lib/schemas";

// Test contract: makes a fresh user and returns a bearer token for it.
export async function POST(req: Request) {
  const { data, error } = await readBody(req, evalUser);
  if (error) return error;

  // A test user has no address, so we use the middle of the city's restaurants.
  const inCity = restaurants.filter((r) => r.city === data.city);
  const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const lat = average(inCity.map((r) => r.lat));
  const lng = average(inCity.map((r) => r.lng));

  // "!" is not a valid password hash, so nobody can log in as this user.
  const [user] = await query<{ id: number }>(
    `INSERT INTO users (email, password_hash, city, diet, allergens, budget, lat, lng)
     VALUES ($1, '!', $2, $3, $4, $5, $6, $7) RETURNING id`,
    [`eval-${randomUUID()}@eval.local`, data.city, data.diet, data.allergens, data.budget, lat, lng],
  );
  return Response.json({ token: await createToken(user.id) });
}
