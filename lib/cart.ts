import type { User } from "./auth";
import { dishes, etaMinutes, isOpen, isSafe, restaurants } from "./catalog";
import { query } from "./db";

export type Item = { dishId: string; qty: number };

export async function getItems(userId: number) {
  const rows = await query<{ items: Item[] }>("SELECT items FROM carts WHERE user_id=$1", [userId]);
  return rows[0]?.items ?? [];
}

// Why this dish cannot be ordered right now, or null if it can.
export function problem(user: User, dishId: string) {
  const d = dishes.find((x) => x.id === dishId);
  if (!d) return "Dish not found";
  const r = restaurants.find((x) => x.id === d.restaurant_id)!;
  if (r.city !== user.city) return "Restaurant is not in your city";
  if (!isOpen(r)) return "Restaurant is closed";
  if (!isSafe(d, user)) return "Dish does not match your diet or allergies";
  return null;
}

// Prices always come from our data, never from the request.
export function view(user: User, items: Item[]) {
  const lines = items.map(({ dishId, qty }) => {
    const d = dishes.find((x) => x.id === dishId)!;
    const r = restaurants.find((x) => x.id === d.restaurant_id)!;
    return { dishId, qty, name: d.name, restaurantId: r.id, price: d.price,
      amount: d.price * qty, eta_minutes: etaMinutes(d, r, user) };
  });
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  return { items: lines, total, over_budget: total > user.budget, large_order: total > 2000,
    eta_minutes: Math.max(0, ...lines.map((l) => l.eta_minutes)) };
}
