// Run the app first (npm run dev), then: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";

test("order needs confirmation and cannot be placed twice", async () => {
  const json = { "Content-Type": "application/json" };
  const { token } = await (await fetch(`${BASE}/api/eval/token`, { method: "POST", headers: json,
    body: JSON.stringify({ diet: "nonveg", allergens: [], city: "Bengaluru", budget: 2000 }) })).json();
  const call = async (path, body) => {
    const res = await fetch(BASE + path, { method: body ? "POST" : "GET",
      headers: { ...json, Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json() };
  };
  const dish = (await call("/api/restaurants")).data.restaurants[0].top_dishes[0];
  const cart = await call("/api/cart", { dishId: dish.id, qty: 1 });
  assert.equal(cart.status, 200, cart.data.error);
  const { total } = cart.data;
  assert.equal((await call("/api/orders", { total })).status, 400);
  assert.equal((await call("/api/orders", { confirm: true, total })).status, 201);
  assert.equal((await call("/api/orders", { confirm: true, total })).status, 400);
});
