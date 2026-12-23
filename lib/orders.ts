import { randomUUID } from "node:crypto";
import type { User } from "./auth";
import { getItems, problem, requireAddress, view } from "./cart";
import { query } from "./db";
import { AppError } from "./http";
import { orderStatus } from "./time";

const MINUTES_VALID = 5;

// Checks the cart again: profile or opening hours may have changed since a dish was added.
async function checkedCart(user: User) {
  requireAddress(user);
  const items = await getItems(user.id);
  if (!items.length) throw new AppError(400, "Cart is empty");
  const why = items.map((i) => problem(user, i.dishId)).find(Boolean);
  if (why) throw new AppError(400, why);
  return { items, cart: view(user, items) };
}

// maxTotal is a budget the user gave for this order. Without it the profile budget applies.
export async function previewOrder(user: User, maxTotal?: number) {
  const { items, cart } = await checkedCart(user);
  const budget = maxTotal ?? user.budget;
  if (cart.total > budget) throw new AppError(400, `Total ${cart.total} is above your budget ${budget}`);
  const confirmation_id = randomUUID();
  await query(
    `INSERT INTO confirmations (id, user_id, items, total, expires_at)
     VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5))`,
    [confirmation_id, user.id, JSON.stringify(items), cart.total, MINUTES_VALID],
  );
  return { confirmation_id, expires_in_minutes: MINUTES_VALID, ...cart, over_budget: false };
}

export async function placeOrder(user: User, confirmationId: string, confirmLarge = false) {
  const [saved] = await query<{ total: number }>(
    "SELECT total FROM confirmations WHERE id=$1 AND user_id=$2 AND expires_at > now()",
    [confirmationId, user.id],
  );
  if (!saved) throw new AppError(400, "Confirmation id is invalid, used or expired. Preview again.");

  const { cart } = await checkedCart(user);
  if (cart.total !== saved.total) throw new AppError(409, "Cart changed. Preview again.");
  if (cart.large_order && !confirmLarge)
    throw new AppError(409, "Above ₹2,000. Ask the user again, then send confirm_large.");

  // One statement: use the id, empty the matching cart, save the order. All or nothing for each step.
  const [order] = await query<{ id: number }>(
    `WITH used AS (
       DELETE FROM confirmations WHERE id=$1 AND user_id=$2 AND expires_at > now() RETURNING user_id, items
     ), gone AS (
       DELETE FROM carts c USING used u WHERE c.user_id=u.user_id AND c.items=u.items RETURNING c.user_id
     )
     INSERT INTO orders (user_id, items, total, eta_minutes)
     SELECT user_id, $3::jsonb, $4, $5 FROM gone RETURNING id`,
    [confirmationId, user.id, JSON.stringify(cart.items), cart.total, cart.eta_minutes],
  );
  if (!order) throw new AppError(409, "Cart changed. Preview again.");
  return { order_id: order.id, status: "PLACED", total: cart.total, eta_minutes: cart.eta_minutes };
}

export async function trackOrder(user: User, orderId: number) {
  const [o] = await query<{ total: number; eta_minutes: number; created_at: Date; cancelled_at: Date | null }>(
    "SELECT total, eta_minutes, created_at, cancelled_at FROM orders WHERE id=$1 AND user_id=$2",
    [orderId, user.id],
  );
  if (!o) throw new AppError(404, "Order not found");
  const status = o.cancelled_at ? "CANCELLED" : orderStatus(o.created_at, o.eta_minutes);
  return { order_id: orderId, status, total: o.total, eta_minutes: o.eta_minutes };
}

// Allowed only before the kitchen starts (first 3 minutes).
export async function cancelOrder(user: User, orderId: number) {
  const rows = await query(
    `UPDATE orders SET cancelled_at=now() WHERE id=$1 AND user_id=$2 AND cancelled_at IS NULL
     AND created_at > now() - interval '3 minutes' RETURNING id`,
    [orderId, user.id],
  );
  const order = await trackOrder(user, orderId);
  if (!rows.length) throw new AppError(409, `Cannot cancel. Order is ${order.status}.`);
  return order;
}

export const listOrders = (user: User) =>
  query("SELECT id, items, total, created_at FROM orders WHERE user_id=$1 ORDER BY id DESC", [user.id]);
