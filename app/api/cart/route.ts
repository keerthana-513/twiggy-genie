import { z } from "zod";
import { getUser } from "@/lib/auth";
import { getItems, problem, view } from "@/lib/cart";
import { dishes } from "@/lib/catalog";
import { query } from "@/lib/db";
import { fail, readBody } from "@/lib/http";

const body = z.object({ dishId: z.string().max(10), qty: z.number().int().min(0).max(20) });
const restaurantOf = (id: string) => dishes.find((d) => d.id === id)?.restaurant_id;

export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  if (user.lat === null) return fail(400, "Save your address first");
  return Response.json(view(user, await getItems(user.id)));
}

// Sets the quantity of one dish. qty 0 removes it.
export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  if (user.lat === null) return fail(400, "Save your address first");
  const { data, error } = await readBody(req, body);
  if (error) return error;

  const items = (await getItems(user.id)).filter((i) => i.dishId !== data.dishId);
  if (data.qty > 0) {
    const why = problem(user, data.dishId);
    if (why) return fail(400, why);
    if (items.some((i) => restaurantOf(i.dishId) !== restaurantOf(data.dishId)))
      return fail(409, "Your cart has dishes from another restaurant. Remove them first.");
    items.push(data);
  }
  await query(
    "INSERT INTO carts (user_id, items) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET items=$2",
    [user.id, JSON.stringify(items)],
  );
  return Response.json(view(user, items));
}
