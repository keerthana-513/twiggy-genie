import { z } from "zod";
import { getUser } from "@/lib/auth";
import { getItems, problem, view } from "@/lib/cart";
import { query } from "@/lib/db";
import { fail, readBody } from "@/lib/http";

const body = z.object({
  confirm: z.literal(true, "Confirm the order first"),
  total: z.number().int(),
  confirmLarge: z.boolean().optional(),
});

export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  const orders = await query(
    "SELECT id, items, total, created_at FROM orders WHERE user_id=$1 ORDER BY id DESC", [user.id]);
  return Response.json({ orders });
}

export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  if (user.lat === null) return fail(400, "Save your address first");
  const { data, error } = await readBody(req, body);
  if (error) return error;

  const items = await getItems(user.id);
  if (!items.length) return fail(400, "Cart is empty");
  // Check again: profile or opening hours may have changed since the dish was added.
  const why = items.map((i) => problem(user, i.dishId)).find(Boolean);
  if (why) return fail(400, why);

  const cart = view(user, items);
  if (data.total !== cart.total) return fail(409, `Total is now ${cart.total}. Confirm again.`);
  if (cart.over_budget) return fail(400, `Total ${cart.total} is above your budget ${user.budget}`);
  if (cart.large_order && !data.confirmLarge) return fail(409, "Above 2000. Send confirmLarge to confirm again.");

  // One statement: empties the cart and saves the order, so a double click cannot order twice.
  const rows = await query<{ id: number }>(
    `WITH gone AS (DELETE FROM carts WHERE user_id=$1 AND items=$2::jsonb RETURNING user_id)
     INSERT INTO orders (user_id, items, total) SELECT user_id, $3::jsonb, $4 FROM gone RETURNING id`,
    [user.id, JSON.stringify(items), JSON.stringify(cart.items), cart.total],
  );
  if (!rows.length) return fail(409, "Cart changed. Check it and confirm again.");
  return Response.json({ orderId: rows[0].id, total: cart.total, eta_minutes: cart.eta_minutes }, { status: 201 });
}
